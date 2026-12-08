import { useCallback, useEffect, useRef, useState } from 'react';
import { JogoProvider, useJogo } from '../../jogo/JogoContext';
import { REGIOES, dinheiro } from '../../jogo/dados';
import { atualizarRemotos, type EmissoraServidor } from '../../jogo/multi';
import {
  aplicarRedeServidor, atualizarRedesRemotas, confirmarRede, marcarEmissorasDaRede, novoJogoRede, numerosDaRede, pendenteRede, type RedeServidor,
} from '../../jogo/redesMulti';
import { minhaRede, type TipoRede } from '../../jogo/redes';
import { supabase, traduzirErro } from '../../services/supabase';
import AreaRede from '../operadora/AreaRede';
import type { PacoteMulti } from '../operadora/Pacote';

const SYNC_MS = 45_000;
const CAMPOS = 'id, dono, tipo, nome, cor, logo, regiao, clientes, avaliacao, qualidade, preco, evento, caixa';
const CORES = ['#e5484d', '#2f9e44', '#2563eb', '#7c3aed', '#f59f00', '#e50914', '#0ea5e9', '#db2777'];

/** Fundar operadora de cabo ou streaming no servidor. */
function FundarRedeMulti({ onFeito }: { onFeito: () => Promise<void> }) {
  const [tipo, setTipo] = useState<TipoRede>('cabo');
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(CORES[0]);
  const [regiao, setRegiao] = useState('rj');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const fundar = async () => {
    if (nome.trim().length < 2) { setMsg('Dê um nome à sua rede.'); return; }
    setOcupado(true);
    const { error } = await supabase.rpc('fundar_rede', { p_tipo: tipo, p_nome: nome.trim(), p_cor: cor, p_logo: null, p_regiao: regiao });
    setOcupado(false);
    if (error) {
      setMsg(/fundar_rede|redes/.test(error.message) && /function|relation|exist/.test(error.message) ? 'Rode o script 008_redes.sql no Supabase para liberar operadoras e streamings no multiplayer.'
        : /redes_nome_unico/.test(error.message) ? 'Já existe uma rede com esse nome.' : traduzirErro(error.message));
      return;
    }
    await onFeito();
  };
  return (
    <section className="bloco fundar-rede">
      <h2>Fundar operadora ou streaming</h2>
      <p className="dica">Uma rede por conta. Operadoras de cabo transmitem as emissoras dos jogadores da região: se a sua rede cai, o canal delas cai junto. Streamings disputam assinantes com catálogo e originais.</p>
      <div className="opcoes-linha">
        <button className={`tipo ${tipo === 'cabo' ? 'ativo' : ''}`} onClick={() => setTipo('cabo')}><strong>🛰️ Operadora de cabo</strong><small>Rede, técnicos, pacote de canais</small></button>
        <button className={`tipo ${tipo === 'streaming' ? 'ativo' : ''}`} onClick={() => setTipo('streaming')}><strong>▶️ Streaming</strong><small>Servidores, catálogo, originais</small></button>
      </div>
      <label className="campo"><span>Nome</span><input value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'cabo' ? 'Ex.: Cabo Norte' : 'Ex.: VejaJá'} /></label>
      <label className="campo"><span>Região</span>
        <select value={regiao} onChange={(e) => setRegiao(e.target.value)}>{REGIOES.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>
      </label>
      <div className="cores">{CORES.map((c) => <button key={c} className={`cor ${cor === c ? 'ativo' : ''}`} style={{ background: c }} onClick={() => setCor(c)} aria-label={c} />)}</div>
      {msg && <div className="alerta">{msg}</div>}
      <button className="botao botao--principal" disabled={ocupado} onClick={fundar}>{ocupado ? 'Fundando…' : 'Fundar rede'}</button>
    </section>
  );
}

/** Mantém a rede e o servidor conversando: caixa, números publicados, rivais e emissoras transmitidas. */
function SincronizadorRede({ rede, onStatus }: { rede: RedeServidor; onStatus: (s: string) => void }) {
  const { estado, agir } = useJogo();
  const ref = useRef(estado);
  ref.current = estado;
  const ocupado = useRef(false);

  useEffect(() => { agir((e) => aplicarRedeServidor(e, rede)); }, [rede, agir]);

  useEffect(() => {
    const rodar = async () => {
      const e = ref.current;
      if (!e || ocupado.current || !minhaRede(e)) return;
      ocupado.current = true;
      try {
        const numeros = numerosDaRede(e);
        const { data, error } = await supabase.rpc('sincronizar_rede', numeros);
        if (error) { onStatus(traduzirErro(error.message)); return; }
        agir((x) => confirmarRede(x, data as RedeServidor, numeros.p_delta));
        const { data: rivais } = await supabase.from('redes').select(CAMPOS).eq('regiao', rede.regiao);
        if (rivais) agir((x) => atualizarRedesRemotas(x, rivais as RedeServidor[]));
        if (rede.tipo === 'cabo') {
          const { data: emissoras } = await supabase.from('emissoras').select('*').eq('regiao', rede.regiao);
          if (emissoras) {
            const lista = emissoras as (EmissoraServidor & { operadora?: string | null })[];
            agir((x) => { atualizarRemotos(x, lista); marcarEmissorasDaRede(x, lista.filter((m) => m.operadora === rede.id).map((m) => m.id)); });
          }
        }
        onStatus(`Sincronizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
      } catch (err) {
        onStatus(traduzirErro((err as Error).message));
      } finally {
        ocupado.current = false;
      }
    };
    const primeiro = window.setTimeout(rodar, 1500);
    const id = window.setInterval(rodar, SYNC_MS);
    const aoEsconder = () => { if (document.visibilityState === 'hidden') rodar(); };
    document.addEventListener('visibilitychange', aoEsconder);
    return () => { window.clearTimeout(primeiro); window.clearInterval(id); document.removeEventListener('visibilitychange', aoEsconder); };
  }, [rede.id, rede.regiao, rede.tipo, agir, onStatus]);
  return null;
}

function Conteudo({ rede }: { rede: RedeServidor }) {
  const { estado } = useJogo();
  const [status, setStatus] = useState('conectando…');
  const [propostas, setPropostas] = useState<PacoteMulti['propostas']>([]);
  const carregarPropostas = useCallback(async () => {
    if (rede.tipo !== 'cabo') return;
    const { data } = await supabase.from('propostas_pacote').select('id, emissora, de, valor').eq('rede', rede.id).eq('status', 'aberta');
    if (!data) return;
    const ids = [...new Set(data.map((x) => x.emissora as string))];
    const { data: ems } = ids.length ? await supabase.from('emissoras').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((ems || []).map((x) => [x.id, x.nome]));
    setPropostas(data.map((x) => ({ id: x.id as string, emissora: x.emissora as string, de: x.de as 'rede' | 'emissora', valor: Number(x.valor), nome: nomes[x.emissora as string] || 'Emissora' })));
  }, [rede.id, rede.tipo]);
  useEffect(() => { carregarPropostas(); const t = window.setInterval(carregarPropostas, 30000); return () => window.clearInterval(t); }, [carregarPropostas]);
  const chamar = async (nome: string, args: Record<string, unknown>) => {
    const { error } = await supabase.rpc(nome, args);
    await carregarPropostas();
    if (!error) return null;
    if (/propostas_pacote_uma_aberta/.test(error.message)) return 'Já existe um convite aberto para essa emissora.';
    if (/propor_pacote|responder_pacote|remover_do_pacote/.test(error.message) && /function/.test(error.message)) return 'Rode o script 009_pacotes.sql no Supabase.';
    return traduzirErro(error.message);
  };
  const pacoteMulti: PacoteMulti = {
    propostas,
    convidar: (emissoraId, valor) => chamar('propor_pacote', { p_rede: rede.id, p_emissora: emissoraId, p_valor: valor }),
    responder: (id, aceitar) => chamar('responder_pacote', { p_id: id, p_aceitar: aceitar }),
    remover: (emissoraId) => chamar('remover_do_pacote', { p_emissora: emissoraId }),
  };
  const onStatus = useCallback((s: string) => setStatus(s), []);
  const falta = estado ? pendenteRede(estado) : 0;
  const nomeRegiao = REGIOES.find((r) => r.id === rede.regiao)?.nome;
  const rivais = (estado?.redes || []).filter((r) => r.remoto && r.tipo === rede.tipo).length;
  return (
    <>
      <SincronizadorRede rede={rede} onStatus={onStatus} />
      <small className="status-sync">🔄 {status}{falta ? ` · ${dinheiro(falta)} a confirmar` : ''} · {nomeRegiao} · {rivais} rede(s) de jogadores na disputa</small>
      {estado ? <AreaRede tipo={rede.tipo} pacoteMulti={rede.tipo === 'cabo' ? pacoteMulti : undefined} /> : <div className="vazio">Preparando sua rede…</div>}
    </>
  );
}

/** Operadora de cabo / streaming do multiplayer. */
export default function RedeMulti({ uid }: { uid: string }) {
  const [rede, setRede] = useState<RedeServidor | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('redes').select(CAMPOS).eq('dono', uid).maybeSingle();
    setCarregando(false);
    if (error) { setErro(/redes/.test(error.message) ? 'Rode o script 008_redes.sql no Supabase para liberar operadoras e streamings no multiplayer.' : traduzirErro(error.message)); return; }
    setErro(null);
    setRede((data as RedeServidor) || null);
  }, [uid]);
  useEffect(() => { carregar(); }, [carregar]);
  if (carregando) return <div className="vazio">Conectando ao servidor…</div>;
  if (erro) return <div className="alerta">{erro}</div>;
  if (!rede) return <FundarRedeMulti onFeito={carregar} />;
  return (
    <JogoProvider modo="rede" criar={() => novoJogoRede(rede)}>
      <Conteudo rede={rede} />
    </JogoProvider>
  );
}
