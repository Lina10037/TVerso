import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Estado } from './tipos';
import { VERSAO, migrar, novoJogo, sincronizar, type ConfigJogo } from './motor';
import { agoraNaRegiao } from './tempo';
import { useAuth } from '../services/auth';
import { supabase } from '../services/supabase';

/** O save é por conta e por modo: fica no aparelho e na nuvem (tabela saves). */
type Modo = 'single' | 'multi' | 'rede';
const modoAtual: Modo = 'single';
const prefixo = (m: Modo) => (m === 'multi' ? 'tverso.multi' : m === 'rede' ? 'tverso.rede' : 'tverso.jogo');
const chaveDe = (uid: string, m: Modo = modoAtual) => `${prefixo(m)}.${uid}`;
const chaveData = (uid: string, m: Modo = modoAtual) => `${prefixo(m)}.${uid}.em`;
/** false se o banco ainda não tem a coluna saves.modo (script 005 não rodado) */
let nuvemTemModo = true;
/** De quanto em quanto tempo o jogo confere o relógio real */
const CONFERIR_MS = 5000;
/** De quanto em quanto tempo o save vai para a nuvem (se mudou) */
const NUVEM_MS = 30000;

interface Jogo {
  estado: Estado | null;
  /** problema ao carregar o save (o jogo não começa do zero por cima dele) */
  erroCarga: string | null;
  recarregar: () => void;
  /** false enquanto o save da conta está sendo carregado */
  pronto: boolean;
  /** Executa uma ação no estado (recebe uma cópia). Retorna a mensagem de erro, se houver. */
  agir: (acao: (e: Estado) => string | null | void) => string | null;
  iniciar: (cfg: ConfigJogo) => void;
  /** Troca o jogo inteiro por outro estado (ex.: ao fundar a produtora) */
  substituir: (e: Estado) => void;
  apagar: () => void;
}

const Ctx = createContext<Jogo | null>(null);

/** Guarda uma cópia de segurança do save que vai ser substituído (nunca se perde um jogo sem cópia). */
function guardarCopia(uid: string, m: Modo, dados: unknown) {
  try { if (dados) localStorage.setItem(`${chaveDe(uid, m)}.copia`, JSON.stringify(dados)); } catch { /* sem espaço */ }
}

/** Abre um save: migra versões antigas; se não der, devolve null (sem apagar nada). */
function abrir(dados: unknown): Estado | null {
  try {
    if (!dados || typeof dados !== 'object' || !Array.isArray((dados as Estado).canais)) return null;
    return migrar(dados as Estado);
  } catch {
    return null;
  }
}

function lerLocal(uid: string, m: Modo): { estado: Estado | null; em: number; bruto: string | null } {
  try {
    let bruto = localStorage.getItem(chaveDe(uid, m));
    // save antigo (antes do login): passa para a primeira conta que entrar
    if (!bruto && m === 'single' && localStorage.getItem('tverso.jogo')) {
      bruto = localStorage.getItem('tverso.jogo');
      localStorage.removeItem('tverso.jogo');
    }
    if (!bruto) return { estado: null, em: 0, bruto: null };
    return { estado: abrir(JSON.parse(bruto)), em: Number(localStorage.getItem(chaveData(uid, m)) || 0), bruto };
  } catch {
    return { estado: null, em: 0, bruto: null };
  }
}

function gravarLocal(uid: string, e: Estado, m: Modo) {
  try {
    localStorage.setItem(chaveDe(uid, m), JSON.stringify(e));
    localStorage.setItem(chaveData(uid, m), String(Date.now()));
  } catch {
    /* sem armazenamento */
  }
}

async function enviarNuvem(uid: string, e: Estado, m: Modo) {
  if (!nuvemTemModo) {
    if (m !== 'single') return; // sem o script 005, o multiplayer fica só no aparelho
    await supabase.from('saves').upsert({ dono: uid, versao: e.versao, dados: e, atualizado_em: new Date().toISOString() });
    return;
  }
  const { error } = await supabase.from('saves').upsert({ dono: uid, modo: m, versao: e.versao, dados: e, atualizado_em: new Date().toISOString() }, { onConflict: 'dono,modo' });
  if (error && /saves_modo_valido/.test(error.message)) return; // banco sem o script 008: a rede fica só no aparelho
  if (error && /modo/.test(error.message)) { nuvemTemModo = false; return enviarNuvem(uid, e, m); }
  if (error) throw error;
}

async function lerNuvem(uid: string, m: Modo) {
  if (nuvemTemModo) {
    const r = await supabase.from('saves').select('versao, dados, atualizado_em').eq('dono', uid).eq('modo', m).maybeSingle();
    if (!r.error || !/modo/.test(r.error.message)) return r;
    nuvemTemModo = false;
  }
  if (m !== 'single') return { data: null, error: null };
  return supabase.from('saves').select('versao, dados, atualizado_em').eq('dono', uid).maybeSingle();
}

interface PropsJogo {
  children: ReactNode;
  /** single (padrão) ou multi */
  modo?: Modo;
  /** multiplayer: cria o jogo quando ainda não há save */
  criar?: () => Estado;
}

export function JogoProvider({ children, modo = 'single', criar }: PropsJogo) {
  const uid = useAuth().perfil?.id;
  const criarRef = useRef(criar);
  criarRef.current = criar;
  const [estado, setEstado] = useState<Estado | null>(null);
  const [pronto, setPronto] = useState(false);
  const ref = useRef(estado);
  ref.current = estado;
  const uidRef = useRef<string | undefined>(undefined);
  const sujo = useRef(false);

  // ao entrar numa conta: carrega o save mais recente (aparelho ou nuvem).
  // Regra de segurança: nada vai para a nuvem antes de a nuvem ter sido lida com sucesso,
  // e um jogo novo nunca é criado por cima de um save que não conseguimos ler.
  const confiavel = useRef(false);
  const seqCarregado = useRef(0);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const recarregar = useCallback(() => setTentativa((t) => t + 1), []);
  useEffect(() => {
    uidRef.current = uid;
    sujo.current = false;
    confiavel.current = false;
    setEstado(null);
    setErroCarga(null);
    if (!uid) { setPronto(false); return; }
    setPronto(false);
    let cancelado = false;
    const local = lerLocal(uid, modo);
    const terminar = (e: Estado | null, erro: string | null = null) => {
      if (cancelado) return;
      seqCarregado.current = e?.seq || 0;
      setEstado(e);
      setErroCarga(erro);
      setPronto(true);
    };
    lerNuvem(uid, modo).then(
      ({ data, error }) => {
        try {
          if (error) {
            // nuvem fora do ar: segue com o save do aparelho, mas não envia nada até conseguir ler a nuvem
            if (local.estado) return terminar(local.estado);
            return terminar(null, local.bruto ? 'Seu save deste aparelho não pôde ser aberto e a nuvem não respondeu. Nada foi apagado: tente de novo.' : 'Não foi possível carregar seu jogo da nuvem agora. Nada foi apagado: confira a internet e tente de novo.');
          }
          confiavel.current = true;
          const nuvem = data ? abrir(data.dados) : null;
          const emNuvem = data ? new Date(data.atualizado_em).getTime() : 0;
          if (data && !nuvem && !local.estado) {
            return terminar(null, 'Seu save na nuvem é de uma versão que este aparelho não abriu. Nada foi apagado: atualize a página.');
          }
          let escolhido = local.estado;
          if (nuvem && (!escolhido || emNuvem > local.em)) {
            if (escolhido) guardarCopia(uid, modo, escolhido);
            escolhido = nuvem;
          } else if (escolhido && data) {
            guardarCopia(uid, modo, data.dados);
            sujo.current = true; // aparelho mais novo: envia
          } else if (escolhido && !data) sujo.current = true;
          if (data && !nuvem) confiavel.current = false; // não sobrescreve um save que não conseguimos abrir
          if (!escolhido && criarRef.current) { escolhido = criarRef.current(); sujo.current = true; }
          terminar(escolhido);
        } catch {
          terminar(local.estado, local.estado ? null : 'Erro ao abrir o save. Nada foi apagado: tente de novo.');
        }
      },
      () => terminar(local.estado, local.estado ? null : 'Não foi possível carregar seu jogo agora. Nada foi apagado: tente de novo.'),
    );
    return () => { cancelado = true; };
  }, [uid, modo, tentativa]);

  // salva no aparelho a cada mudança e marca para enviar à nuvem
  useEffect(() => {
    if (estado && uidRef.current && pronto) {
      gravarLocal(uidRef.current, estado, modo);
      sujo.current = true;
    }
  }, [estado, pronto]);

  // envia para a nuvem de tempos em tempos e ao sair/esconder a página
  useEffect(() => {
    if (!uid) return;
    const enviar = () => {
      const e = ref.current;
      if (!confiavel.current && e && uidRef.current === uid) {
        // a nuvem não respondeu no começo: tenta de novo e só libera o envio se a nuvem não tiver nada mais novo
        const emLocal = Number(localStorage.getItem(chaveData(uid, modo)) || Date.now());
        lerNuvem(uid, modo).then(({ data, error }) => {
          if (!error && (!data || new Date(data.atualizado_em).getTime() <= emLocal)) confiavel.current = true;
        }, () => {});
        return;
      }
      if (!sujo.current || !e || uidRef.current !== uid || !confiavel.current) return;
      // proteção: um jogo "mais novo" que o carregado (seq menor) só sobe se foi criado de propósito
      if (seqCarregado.current && (e.seq || 0) < seqCarregado.current) return;
      sujo.current = false;
      enviarNuvem(uid, e, modo).catch(() => { sujo.current = true; });
    };
    const id = window.setInterval(enviar, NUVEM_MS);
    const aoEsconder = () => { if (document.visibilityState === 'hidden') enviar(); };
    document.addEventListener('visibilitychange', aoEsconder);
    window.addEventListener('pagehide', enviar);
    return () => {
      enviar();
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', aoEsconder);
      window.removeEventListener('pagehide', enviar);
    };
  }, [uid, modo]);

  // relógio do jogo: segue o horário real da região (e recupera o tempo em que o jogo ficou fechado)
  const falido = estado?.falido || false;
  const temJogo = !!estado;
  useEffect(() => {
    if (!temJogo || falido) return;
    const tic = () => {
      setEstado((anterior) => {
        if (!anterior) return anterior;
        const agora = agoraNaRegiao(anterior.regiao);
        if (agora.dia === anterior.dia && agora.minuto === anterior.minuto) return anterior;
        try {
          const e = structuredClone(anterior);
          sincronizar(e);
          return e;
        } catch (err) {
          console.error('Erro no relógio do jogo', err);
          return anterior;
        }
      });
    };
    tic();
    const id = window.setInterval(tic, CONFERIR_MS);
    return () => window.clearInterval(id);
  }, [temJogo, falido]);

  const agir = useCallback((acao: (e: Estado) => string | null | void) => {
    const atual = ref.current;
    if (!atual) return 'Nenhum jogo em andamento.';
    const e = structuredClone(atual);
    const erro = acao(e) || null;
    if (!erro) {
      ref.current = e;
      // se o relógio avançou nesse meio-tempo, aplica a ação de novo no estado mais recente
      setEstado((anterior) => {
        if (!anterior || anterior === atual) return e;
        const e2 = structuredClone(anterior);
        acao(e2);
        return e2;
      });
    }
    return erro;
  }, []);

  const iniciar = useCallback((cfg: ConfigJogo) => {
    const e = novoJogo(cfg);
    seqCarregado.current = 0;
    setEstado(e);
    if (uidRef.current && confiavel.current) enviarNuvem(uidRef.current, e, modo).catch(() => { sujo.current = true; });
  }, [modo]);

  const substituir = useCallback((e: Estado) => {
    ref.current = e;
    seqCarregado.current = 0;
    setEstado(e);
    if (uidRef.current && confiavel.current) enviarNuvem(uidRef.current, e, modo).catch(() => { sujo.current = true; });
  }, [modo]);

  const apagar = useCallback(() => {
    const u = uidRef.current;
    if (u && ref.current) guardarCopia(u, modo, ref.current);
    try { if (u) { localStorage.removeItem(chaveDe(u, modo)); localStorage.removeItem(chaveData(u, modo)); } } catch { /* ignora */ }
    if (u) (nuvemTemModo ? supabase.from('saves').delete().eq('dono', u).eq('modo', modo) : supabase.from('saves').delete().eq('dono', u)).then(() => {}, () => {});
    sujo.current = false;
    setEstado(null);
  }, [modo]);

  if (erroCarga && !estado) {
    return (
      <div className="carregando">
        <span className="ao-vivo">● SEM SINAL COM A NUVEM</span>
        <p style={{ maxWidth: 420, textAlign: 'center' }}>{erroCarga}</p>
        <button className="botao botao--principal" onClick={recarregar}>Tentar de novo</button>
      </div>
    );
  }
  return <Ctx.Provider value={{ estado, pronto, erroCarga, recarregar, agir, iniciar, substituir, apagar }}>{children}</Ctx.Provider>;
}

export function useJogo() {
  const j = useContext(Ctx);
  if (!j) throw new Error('useJogo fora do JogoProvider');
  return j;
}
