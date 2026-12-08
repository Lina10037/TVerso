import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Estado } from './tipos';
import { VERSAO, migrar, novoJogo, sincronizar, type ConfigJogo } from './motor';
import { agoraNaRegiao } from './tempo';
import { useAuth } from '../services/auth';
import { supabase } from '../services/supabase';

/** O save é por conta e por modo: fica no aparelho e na nuvem (tabela saves). */
type Modo = 'single' | 'multi';
const modoAtual: Modo = 'single';
const prefixo = (m: Modo) => (m === 'multi' ? 'tverso.multi' : 'tverso.jogo');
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

function lerLocal(uid: string, m: Modo): { estado: Estado | null; em: number } {
  try {
    let bruto = localStorage.getItem(chaveDe(uid, m));
    // save antigo (antes do login): passa para a primeira conta que entrar
    if (!bruto && m === 'single' && localStorage.getItem('tverso.jogo')) {
      bruto = localStorage.getItem('tverso.jogo');
      localStorage.removeItem('tverso.jogo');
    }
    if (!bruto) return { estado: null, em: 0 };
    const e = JSON.parse(bruto) as Estado;
    return { estado: migrar(e), em: Number(localStorage.getItem(chaveData(uid, m)) || 0) };
  } catch {
    return { estado: null, em: 0 };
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
    if (m === 'multi') return; // sem o script 005, o multiplayer fica só no aparelho
    await supabase.from('saves').upsert({ dono: uid, versao: e.versao, dados: e, atualizado_em: new Date().toISOString() });
    return;
  }
  const { error } = await supabase.from('saves').upsert({ dono: uid, modo: m, versao: e.versao, dados: e, atualizado_em: new Date().toISOString() }, { onConflict: 'dono,modo' });
  if (error && /modo/.test(error.message)) { nuvemTemModo = false; return enviarNuvem(uid, e, m); }
  if (error) throw error;
}

async function lerNuvem(uid: string, m: Modo) {
  if (nuvemTemModo) {
    const r = await supabase.from('saves').select('versao, dados, atualizado_em').eq('dono', uid).eq('modo', m).maybeSingle();
    if (!r.error || !/modo/.test(r.error.message)) return r;
    nuvemTemModo = false;
  }
  if (m === 'multi') return { data: null, error: null };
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

  // ao entrar numa conta: carrega o save mais recente (aparelho ou nuvem)
  useEffect(() => {
    uidRef.current = uid;
    sujo.current = false;
    setEstado(null);
    if (!uid) { setPronto(false); return; }
    setPronto(false);
    let cancelado = false;
    const local = lerLocal(uid, modo);
    lerNuvem(uid, modo).then(
      ({ data, error }) => {
        if (cancelado) return;
        let escolhido = local.estado;
        const nuvem = !error && data ? migrar(data.dados as Estado) : null;
        if (nuvem) {
          const emNuvem = new Date(data!.atualizado_em).getTime();
          if (!escolhido || emNuvem > local.em) escolhido = nuvem;
        }
        if (escolhido && !error && (!data || new Date(data.atualizado_em).getTime() < local.em)) sujo.current = true; // aparelho mais novo: envia
        if (!escolhido && criarRef.current) { escolhido = criarRef.current(); sujo.current = true; }
        setEstado(escolhido);
        setPronto(true);
      },
      () => { if (!cancelado) { setEstado(local.estado || (criarRef.current ? criarRef.current() : null)); setPronto(true); } },
    );
    return () => { cancelado = true; };
  }, [uid, modo]);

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
      if (!sujo.current || !e || uidRef.current !== uid) return;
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
        const e = structuredClone(anterior);
        sincronizar(e);
        return e;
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
    setEstado(e);
    if (uidRef.current) enviarNuvem(uidRef.current, e, modo).catch(() => { sujo.current = true; });
  }, [modo]);

  const substituir = useCallback((e: Estado) => {
    ref.current = e;
    setEstado(e);
    if (uidRef.current) enviarNuvem(uidRef.current, e, modo).catch(() => { sujo.current = true; });
  }, [modo]);

  const apagar = useCallback(() => {
    const u = uidRef.current;
    try { if (u) { localStorage.removeItem(chaveDe(u, modo)); localStorage.removeItem(chaveData(u, modo)); } } catch { /* ignora */ }
    if (u) (nuvemTemModo ? supabase.from('saves').delete().eq('dono', u).eq('modo', modo) : supabase.from('saves').delete().eq('dono', u)).then(() => {}, () => {});
    sujo.current = false;
    setEstado(null);
  }, [modo]);

  return <Ctx.Provider value={{ estado, pronto, agir, iniciar, substituir, apagar }}>{children}</Ctx.Provider>;
}

export function useJogo() {
  const j = useContext(Ctx);
  if (!j) throw new Error('useJogo fora do JogoProvider');
  return j;
}
