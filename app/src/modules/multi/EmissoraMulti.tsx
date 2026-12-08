import ExpandirSinal, { type AcoesMulti } from '../../components/ExpandirSinal';
import PropostasCabo from '../../components/PropostasCabo';
import { trocarOperadora } from '../../jogo/redes';
import NavMovel, { separar } from '../../components/NavMovel';
import { useMobile } from '../../hooks/useMobile';
import ProtecaoErro from '../../components/ProtecaoErro';
import { useEffect, useRef, useState } from 'react';
import { JogoProvider, useJogo } from '../../jogo/JogoContext';
import { jogadorDe, NOME_TIPO, horasProgramadas } from '../../jogo/motor';
import {
  aplicarServidor, atualizarRemotos, confirmarSincronia, gradeParaPublicar, horasParaPublicar, importarCompras, novoJogoMulti, pendente,
  type CompraServidor, type EmissoraServidor,
} from '../../jogo/multi';
import { trofeusDoJogador } from '../../jogo/premios';
import { CARREGAMENTO_CABO, REGIOES, TRANSMISSORES, dinheiro, precoConcessao } from '../../jogo/dados';
import EscolherNumero from '../../components/EscolherNumero';
import { supabase, traduzirErro } from '../../services/supabase';
import LogoEmissora, { lerLogo } from '../../components/LogoEmissora';
import TV from '../../components/TV';
import SeletorPublico from '../../components/SeletorPublico';
import Grade from '../rede/Grade';
import Mercado from '../rede/Mercado';
import Publicidade from '../rede/Publicidade';
import Audiencia from '../rede/Audiencia';
import Financas from '../rede/Financas';
import Estudio from '../rede/Estudio';
import Talentos from '../rede/Talentos';
import TapeteVermelho from '../comum/TapeteVermelho';
import PilotosAVenda from './PilotosAVenda';
import Redacao from '../rede/Redacao';
import Contratos from '../rede/Contratos';
import PilotosNPC from '../rede/Pilotos';
import Laboratorio from '../rede/Laboratorio';
import AlertaPlantao from '../../components/AlertaPlantao';
import SeletorOperadora from '../../components/SeletorOperadora';
import { aplicarOperadora, atualizarRedesRemotas, type RedeServidor } from '../../jogo/redesMulti';

const SYNC_MS = 45_000;
const mil = (v: number) => Math.round(v / 1000) * 1000;
const fatorDe = (regiao: string) => (REGIOES.find((r) => r.id === regiao)?.pop || 13) / 13;

type Aba = 'central' | 'grade' | 'mercado' | 'publicidade' | 'audiencia' | 'financas' | 'estudio' | 'talentos' | 'pilotos' | 'regiao' | 'premios' | 'redacao' | 'laboratorio' | 'contratos' | 'pilotosnpc';
const ABAS: { id: Aba; nome: string }[] = [
  { id: 'central', nome: '📺 Central' }, { id: 'grade', nome: '📅 Grade' }, { id: 'mercado', nome: '🛒 Mercado' },
  { id: 'publicidade', nome: '🤝 Publicidade' }, { id: 'audiencia', nome: '📈 Audiência' }, { id: 'financas', nome: '💰 Finanças' },
  { id: 'redacao', nome: '📰 Redação' }, { id: 'laboratorio', nome: '🔬 Laboratório' }, { id: 'estudio', nome: '🎥 Estúdio' }, { id: 'talentos', nome: '⭐ Talentos' }, { id: 'pilotosnpc', nome: '🎬 Pilotos' }, { id: 'pilotos', nome: '👥 Pilotos de jogadores' }, { id: 'contratos', nome: '📜 Contratos' },
  { id: 'regiao', nome: '🌍 Região' }, { id: 'premios', nome: '🎖️ Tapete Vermelho' },
];

interface Props {
  uid: string;
  usuario: string;
  minha: EmissoraServidor;
  regiao: EmissoraServidor[];
  donos: Record<string, string>;
  total: number;
  recarregar: () => Promise<void>;
}

/** Mantém o jogo local e o servidor conversando: grade publicada, caixa, rivais e compras. */
function Sincronizador({ minha, donos, recarregar, onStatus }: { minha: EmissoraServidor; donos: Record<string, string>; recarregar: () => Promise<void>; onStatus: (s: string) => void }) {
  const { estado, agir } = useJogo();
  const ref = useRef(estado);
  ref.current = estado;
  const gradeEnviada = useRef('');
  const ocupado = useRef(false);
  const donosRef = useRef(donos);
  donosRef.current = donos;
  const minhaRef = useRef(minha);
  minhaRef.current = minha;

  // dados do servidor (implantação, caixa) → jogo
  useEffect(() => { agir((e) => aplicarServidor(e, minha)); }, [minha, agir]);

  useEffect(() => {
    const rodar = async () => {
      const e = ref.current;
      if (!e || ocupado.current) return;
      ocupado.current = true;
      try {
        const eu = jogadorDe(e);
        // 1) grade
        const grade = gradeParaPublicar(e);
        const texto = JSON.stringify(grade);
        if (texto !== gradeEnviada.current) {
          const { error } = await supabase.rpc('publicar_grade', { p_grade: grade, p_horas: horasParaPublicar(e) });
          if (error) { onStatus(/publicar_grade/.test(error.message) ? 'Rode o script 005_multiplayer.sql no Supabase para o multiplayer funcionar.' : traduzirErro(error.message)); return; }
          gradeEnviada.current = texto;
        }
        // 2) resultado
        const enviado = Math.round(pendente(e));
        const media = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 0;
        const { data, error } = await supabase.rpc('sincronizar_emissora', {
          p_delta: enviado, p_aud: e.audAgora?.[eu.id] || 0, p_aud_semana: Math.round(media * 100) / 100, p_prestigio: Math.round(eu.prestigio),
          p_cobertura: eu.cobertura, p_assinantes: eu.assinantes, p_trofeus: trofeusDoJogador(e).length,
        });
        if (error) { onStatus(traduzirErro(error.message)); return; }
        agir((x) => confirmarSincronia(x, data as EmissoraServidor, enviado));
        // 3) rivais da região
        const { data: lista } = await supabase.from('emissoras').select('*').eq('regiao', minha.regiao);
        if (lista) agir((x) => atualizarRemotos(x, lista as EmissoraServidor[], donosRef.current));
        // 3b) operadoras e streamings de jogadores (o sinal do cabo depende da rede escolhida)
        const { data: redes, error: errRedes } = await supabase.from('redes').select('id, dono, tipo, nome, cor, logo, regiao, clientes, avaliacao, qualidade, preco, evento, caixa').eq('regiao', minha.regiao);
        if (!errRedes && redes) agir((x) => { atualizarRedesRemotas(x, redes as RedeServidor[]); aplicarOperadora(x, minhaRef.current.operadora); });
        // 4) produções compradas
        const { data: compras } = await supabase.from('producoes').select('id, titulo, genero, qualidade, episodios, duracao, dados').eq('comprador', minha.id).eq('status', 'vendida');
        if (compras?.length) agir((x) => importarCompras(x, compras as CompraServidor[]));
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
  }, [minha.id, minha.regiao, agir, onStatus, recarregar]);

  return null;
}

/** Central do multiplayer: TV ao vivo, números e a implantação no servidor. */
function CentralMulti({ minha, usuario, recarregar }: { minha: EmissoraServidor; usuario: string; recarregar: () => Promise<void> }) {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupados, setOcupados] = useState<Record<number, string>>({});
  useEffect(() => {
    supabase.from('emissoras').select('numero, nome').eq('regiao', minha.regiao).eq('concessao', true).then(({ data }) => setOcupados(Object.fromEntries((data || []).map((x) => [x.numero as number, x.nome as string]))));
  }, [minha.regiao, minha.concessao]);
  if (!estado) return <div className="vazio">Preparando sua emissora…</div>;
  const eu = jogadorDe(estado);
  const f = fatorDe(minha.regiao);
  const temAberta = minha.tipo !== 'cabo';
  const temCabo = minha.tipo !== 'aberta';
  const nomeRegiao = REGIOES.find((r) => r.id === minha.regiao)?.nome;
  const horas = horasProgramadas(estado, eu);
  const media = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 0;
  const rivais = estado.canais.filter((c) => c.remoto && c.noAr).length;

  const rpc = async (nome: string, args: Record<string, unknown> = {}, ok = 'Feito!') => {
    setMsg(null);
    const { error } = await supabase.rpc(nome, args);
    if (error) setMsg(traduzirErro(error.message));
    else { setMsg(ok); await recarregar(); }
  };
  const chamar = async (nome: string, args: Record<string, unknown> = {}) => {
    const { error } = await supabase.rpc(nome, args);
    if (error) return /propostas_pacote_uma_aberta/.test(error.message) ? 'Já existe uma proposta aberta com essa operadora.' : traduzirErro(error.message);
    await recarregar();
    return null;
  };
  const acoes: AcoesMulti = {
    abrirSinal: () => chamar('expandir_emissora', { p_para: 'aberta' }),
    ativarCabo: () => chamar('expandir_emissora', { p_para: 'cabo' }),
    contratarNPC: async (redeId) => {
      const erro = await chamar('contratar_operadora');
      if (!erro) agir((e) => { const eu = jogadorDe(e); eu.contratoCabo = true; trocarOperadora(e, eu, redeId); });
      return erro;
    },
    proporJogador: (redeId) => chamar('propor_pacote', { p_rede: redeId, p_emissora: minha.id, p_valor: 0 }),
    concessao: (n) => chamar('comprar_concessao', { p_numero: n }),
    transmissor: (id) => chamar('comprar_transmissor', { p_id: id }),
    ocupados,
  };
  const trocarLogo = async (arquivo?: File) => {
    if (!arquivo) return;
    try {
      const logo = await lerLogo(arquivo);
      const { error } = await supabase.from('emissoras').update({ logo }).eq('id', minha.id);
      if (error) throw error;
      await recarregar();
    } catch (e) { setMsg(traduzirErro((e as Error).message)); }
  };

  return (
    <div className="central">
      <div className="central__marca">
        <label className="logo-trocar" title="Trocar logo">
          <LogoEmissora canal={eu} tamanho={48} />
          <input type="file" accept="image/*" hidden onChange={(e) => trocarLogo(e.target.files?.[0])} />
        </label>
        <div>
          <strong>{eu.nome}</strong>
          <small>{NOME_TIPO[eu.tipo]}{eu.numero ? ` · canal ${eu.numero}` : ''} · {nomeRegiao} · @{usuario}</small>
        </div>
        <span className={`selo ${eu.noAr ? '' : 'selo--vermelho'}`}>{eu.noAr ? '● NO AR' : 'FORA DO AR'}</span>
      </div>

      {eu.tipo !== 'aberta' && <SeletorOperadora aoEscolher={(id) => (id ? rpc('propor_pacote', { p_rede: id, p_emissora: minha.id, p_valor: 0 }, 'Proposta enviada! O dono da operadora vai responder.') : rpc('escolher_operadora', { p_rede: null }, 'Transmissão trocada.'))} />}
      <PropostasCabo emissoraId={minha.id} recarregar={recarregar} />
      {eu.noAr && <ExpandirSinal multi={acoes} />}
      {eu.tipo === 'cabo' && <SeletorPublico tipo={eu.tipo} publico={eu.publico} onMudar={(p) => rpc('definir_publico', { p_publico: p }, 'Público do canal atualizado.')} />}

      <div className="indicadores">
        <div className="indicador"><small>Caixa</small><strong className={eu.caixa < 0 ? 'neg' : ''}>{dinheiro(eu.caixa)}</strong><em>{pendente(estado) ? `${dinheiro(pendente(estado))} a confirmar` : 'confirmado no servidor'}</em></div>
        <div className="indicador"><small>Audiência agora</small><strong>{(estado.audAgora?.[eu.id] || 0).toFixed(1)} pts</strong><em>média da semana {media.toFixed(1)}</em></div>
        <div className="indicador"><small>Prestígio</small><strong>{Math.round(eu.prestigio)}</strong></div>
        <div className="indicador"><small>{temAberta ? 'Cobertura' : 'Assinantes'}</small><strong>{temAberta ? `${Math.round(eu.cobertura * 100)}%` : `${eu.assinantes.toFixed(2)} mi`}</strong></div>
      </div>

      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <TV estado={estado} />
      <p className="dica">Na TV aparecem as emissoras dos outros jogadores de {nomeRegiao} que já estão no ar ({rivais}). A audiência é disputada com elas, minuto a minuto, pela grade que cada uma publicou.</p>

      {!eu.noAr && (
        <section className="implantacao">
          <div className="implantacao__cab">
            <div>
              <span className="selo selo--vermelho">IMPLANTAÇÃO ONLINE</span>
              <h2>Prepare sua emissora</h2>
              <p>Os canais são disputados com os outros jogadores de {nomeRegiao}: quem compra primeiro, leva. Monte a grade (mínimo 84 h na semana) e entre no ar.</p>
            </div>
          </div>
          <div className="passos">
            {temAberta && (
              <div className={`passo ${minha.concessao ? 'ok' : ''}`}>
                <h3>{minha.concessao ? '✅' : '1️⃣'} Concessão de canal</h3>
                {minha.concessao ? <p>Você opera o <strong>canal {minha.numero}</strong>.</p> : (
                  <EscolherNumero ocupados={ocupados} preco={(n) => mil(precoConcessao(n) * f)} onComprar={(n) => rpc('comprar_concessao', { p_numero: n }, `Concessão do canal ${n} aprovada!`)} />
                )}
              </div>
            )}
            {temAberta && (
              <div className={`passo ${minha.transmissor ? 'ok' : ''}`}>
                <h3>{minha.transmissor ? '✅' : '2️⃣'} Transmissor</h3>
                {minha.transmissor ? <p>{TRANSMISSORES.find((t) => t.id === minha.transmissor)?.nome}: cobertura de <strong>{Math.round(Number(minha.cobertura) * 100)}%</strong>.</p> : (
                  <div className="opcoes-linha">
                    {TRANSMISSORES.map((t) => (
                      <button key={t.id} className="tipo" onClick={() => rpc('comprar_transmissor', { p_id: t.id }, `${t.nome} instalado!`)}>
                        <strong>{t.nome}</strong>
                        <small>Cobertura inicial {Math.round(t.cobertura * 100)}%</small>
                        <b className="preco">{dinheiro(mil(t.preco * f))}</b>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {temCabo && (
              <div className={`passo ${minha.contrato_cabo ? 'ok' : ''}`}>
                <h3>{minha.contrato_cabo ? '✅' : '🛰️'} Operadora de cabo</h3>
                {minha.contrato_cabo ? <p>No pacote com <strong>{Number(minha.assinantes).toFixed(2)} mi</strong> de assinantes.</p> : (
                  <button className="botao botao--principal" onClick={() => rpc('contratar_operadora', {}, 'Contrato com a operadora assinado!')}>
                    Assinar contrato · {dinheiro(mil(CARREGAMENTO_CABO * f))}
                  </button>
                )}
              </div>
            )}
            <div className={`passo ${horas >= 84 ? 'ok' : ''}`}>
              <h3>{horas >= 84 ? '✅' : '📅'} Grade mínima</h3>
              <p><strong>{horas} h</strong> de 84 h programadas na semana. Compre programas no Mercado e monte a Grade.</p>
              <span className="progresso"><i style={{ width: `${Math.min(100, (horas / 84) * 100)}%` }} /></span>
            </div>
            <div className="passo">
              <h3>📡 Entrar no ar</h3>
              <p>O servidor confere a concessão, o transmissor ou o contrato de cabo e a grade publicada.</p>
              <button className="botao botao--principal" onClick={() => rpc('colocar_no_ar', {}, '📡 Você está no ar!')}>Colocar no ar</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Regiao({ minha, regiao, donos, total }: Pick<Props, 'minha' | 'regiao' | 'donos' | 'total'>) {
  const nomeRegiao = REGIOES.find((r) => r.id === minha.regiao)?.nome;
  const lista = [...regiao].sort((a, b) => Number(b.no_ar) - Number(a.no_ar) || (b.aud_semana || 0) - (a.aud_semana || 0));
  return (
    <section className="bloco">
      <h3 className="secao-titulo">🌍 Emissoras em {nomeRegiao} ({regiao.length}) · {total} no mundo TVerso</h3>
      <div className="ranking">
        {lista.map((x, i) => (
          <div key={x.id} className={`ranking__linha ${x.id === minha.id ? 'eu' : ''}`}>
            <b className="ranking__pos">{x.no_ar ? `${i + 1}º` : '—'}</b>
            <LogoEmissora canal={{ nome: x.nome, cor: x.cor, logo: x.logo || undefined }} tamanho={34} />
            <span className="ranking__nome">
              <strong>{x.nome}{x.id === minha.id && ' (você)'}</strong>
              <small>@{donos[x.dono] || '…'} · {NOME_TIPO[x.tipo]}{x.numero ? ` · canal ${x.numero}` : ''} · prestígio {x.prestigio}{x.trofeus ? ` · 🏆 ${x.trofeus}` : ''}</small>
            </span>
            <span className="ranking__pts">{x.no_ar ? <>{Number(x.aud_semana || 0).toFixed(1)}<small> pts/sem</small></> : <span className="selo selo--vermelho">FORA DO AR</span>}</span>
          </div>
        ))}
      </div>
      <p className="dica">Chame seus amigos: quem escolher a mesma região disputa audiência com você. A média da semana vem do aparelho de cada jogador.</p>
    </section>
  );
}

function Conteudo(props: Props) {
  const { estado } = useJogo();
  const [aba, setAba] = useState<Aba>(() => {
    try { return (localStorage.getItem('tverso.multi.aba') as Aba) || 'central'; } catch { return 'central'; }
  });
  const [status, setStatus] = useState('Conectando…');
  const mobile = useMobile();
  const ir = (a: Aba) => { setAba(a); try { localStorage.setItem('tverso.multi.aba', a); } catch { /* ignora */ } };
  let corpo;
  switch (aba) {
    case 'grade': corpo = <Grade />; break;
    case 'mercado': corpo = <Mercado />; break;
    case 'publicidade': corpo = <Publicidade />; break;
    case 'audiencia': corpo = <Audiencia />; break;
    case 'financas': corpo = <Financas />; break;
    case 'estudio': corpo = <Estudio />; break;
    case 'talentos': corpo = <Talentos />; break;
    case 'premios': corpo = <TapeteVermelho />; break;
    case 'redacao': corpo = <Redacao />; break;
    case 'contratos': corpo = <Contratos />; break;
    case 'pilotosnpc': corpo = <PilotosNPC />; break;
    case 'laboratorio': corpo = <Laboratorio />; break;
    case 'pilotos': corpo = <PilotosAVenda uid={props.uid} caixa={estado ? jogadorDe(estado).caixa : 0} onMudou={props.recarregar} />; break;
    case 'regiao': corpo = <Regiao {...props} />; break;
    default: corpo = <CentralMulti minha={props.minha} usuario={props.usuario} recarregar={props.recarregar} />;
  }
  return (
    <>
      <Sincronizador minha={props.minha} donos={props.donos} recarregar={props.recarregar} onStatus={setStatus} />
      {mobile ? (
        <NavMovel atual={aba} onIr={(id) => ir(id as Aba)}
          itens={['central', 'grade', 'mercado', 'audiencia', ...ABAS.map((x) => x.id).filter((id) => !['central', 'grade', 'mercado', 'audiencia'].includes(id))]
            .map((id) => ({ id, ...separar(ABAS.find((x) => x.id === id)!.nome) }))} />
      ) : (
        <div className="abas abas--rolar">
          {ABAS.map((x) => <button key={x.id} className={`aba ${aba === x.id ? 'ativo' : ''}`} onClick={() => ir(x.id)}>{x.nome}</button>)}
        </div>
      )}
      <small className="status-sync">🔄 {status}</small>
      {estado ? <ProtecaoErro key={aba} nome={aba}>{corpo}</ProtecaoErro> : <div className="vazio">Preparando sua emissora…</div>}
      <AlertaPlantao onIrRedacao={() => ir('redacao')} />
    </>
  );
}

/** Emissora do multiplayer: o mesmo jogo do single, com rivais reais e dinheiro no servidor. */
export default function EmissoraMulti(props: Props) {
  return (
    <JogoProvider modo="multi" criar={() => novoJogoMulti(props.minha)}>
      <Conteudo {...props} />
    </JogoProvider>
  );
}
