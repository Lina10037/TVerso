import { useEffect, useState } from 'react';
import { NICHOS, GENEROS, REGIOES, dinheiro } from '../../jogo/dados';
import { duracaoTexto } from '../../jogo/tempo';
import { NOME_STATUS, type Producao } from '../../jogo/producao';
import LogoEmissora, { lerLogo } from '../../components/LogoEmissora';
import { useJogo } from '../../jogo/JogoContext';
import { supabase } from '../../services/supabase';
import type { GeneroId } from '../../jogo/tipos';
import BuscaTalentos from './BuscaTalentos';
import FolhaContrato from '../../components/FolhaContrato';
import type { ContratoLicenca } from '../../jogo/contratos';
import EditorProducao from './EditorProducao';
import { useFonte } from './fonte';

export type SecaoProdutora = 'inicio' | 'nova' | 'producoes' | 'roteirista' | 'elenco' | 'pitches' | 'negociacoes' | 'financas';

const CORES = ['#f5c451', '#ff8a3d', '#e84393', '#7b5cff', '#2f7bff', '#3ddc97'];

function FundarProdutora() {
  const f = useFonte();
  const { estado } = useJogo();
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(CORES[0]);
  const [logo, setLogo] = useState<string | undefined>();
  const [regiao, setRegiao] = useState('rj');
  const [msg, setMsg] = useState<string | null>(null);
  const precisaRegiao = f.modo === 'single' && !estado;
  return (
    <div className="fundar">
      <div className="fundar__cab">
        <span className="ao-vivo">● NOVA PRODUTORA · {f.modo === 'multi' ? 'MULTIPLAYER' : 'SINGLE PLAYER'}</span>
        <h2>Abra sua produtora</h2>
        <p>{f.modo === 'multi' ? 'Suas produções aparecem no mural para as emissoras de outros jogadores.' : 'As emissoras da sua região vão avaliar e comprar as suas produções.'}</p>
      </div>
      <div className="fundar__marca">
        <label className="logo-upload">
          <LogoEmissora canal={{ nome: nome || 'Nova Produtora', cor, logo }} tamanho={84} />
          <span>{logo ? 'Trocar logo' : 'Enviar logo'}</span>
          <input type="file" accept="image/*" hidden onChange={async (e) => { const a = e.target.files?.[0]; if (a) { try { setLogo(await lerLogo(a)); } catch (err) { setMsg((err as Error).message); } } }} />
        </label>
        <div className="fundar__marca-campos">
          <label className="campo"><span>Nome da produtora</span><input value={nome} maxLength={30} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Estrela Filmes" /></label>
          <div className="campo"><span>Cor da marca</span><div className="cores">{CORES.map((c) => <button key={c} className={`cor ${c === cor ? 'ativo' : ''}`} style={{ background: c }} onClick={() => setCor(c)} aria-label={c} />)}</div></div>
        </div>
      </div>
      {precisaRegiao && (
        <label className="campo"><span>Região (onde ficam as emissoras que vão comprar suas produções)</span>
          <select value={regiao} onChange={(e) => setRegiao(e.target.value)}>{REGIOES.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>
        </label>
      )}
      {msg && <div className="alerta">{msg}</div>}
      <button className="botao botao--principal" disabled={!nome.trim()} onClick={async () => setMsg(await f.fundar({ nome: nome.trim(), cor, logo, regiao }))}>Abrir produtora 🎬</button>
    </div>
  );
}

export function NovaProducao({ onCriada }: { onCriada: (id: string) => void }) {
  const f = useFonte();
  const [msg, setMsg] = useState<string | null>(null);
  const [nicho, setNicho] = useState('todos');
  const [busca, setBusca] = useState('');
  const termo = busca.trim().toLowerCase();
  const grupos = NICHOS.filter((n) => nicho === 'todos' || n.id === nicho)
    .map((n) => ({ ...n, generos: n.generos.filter((g) => !termo || GENEROS[g].nome.toLowerCase().includes(termo)) }))
    .filter((n) => n.generos.length);
  const cartao = (gid: GeneroId) => {
    const g = GENEROS[gid];
    return (
      <button key={gid} className="formato" onClick={async () => { const r = await f.criar(gid); if (r.id) onCriada(r.id); else setMsg(r.erro || 'Erro'); }}>
        <span>{g.emoji}</span>
        <strong>{g.nome}</strong>
        <small>{g.formato === 'filme' ? 'Filme' : g.formato === 'casa' ? 'Programa' : 'Série'} · {duracaoTexto(g.duracao[0])}{g.duracao[1] !== g.duracao[0] ? `–${duracaoTexto(g.duracao[1])}` : ''}</small>
        <small className="formato__publico">{['🧒', '🧑', '👨', '👴'].filter((_, i) => g.afinidade[i] >= 1).join(' ') || '🌈'} · melhor às {g.horasBoas.slice(0, 2).map((h) => `${h}h`).join(', ')}</small>
      </button>
    );
  };
  return (
    <div className="nova-producao">
      <p className="dica">Escolha o formato. Depois você escreve a ideia, o roteiro, monta o elenco e produz o piloto. Os emojis mostram quem mais assiste: 🧒 crianças · 🧑 jovens · 👨 adultos · 👴 idosos.</p>
      {msg && <div className="alerta">{msg}</div>}
      <div className="nichos">
        <button className={`chip-filtro ${nicho === 'todos' ? 'ativo' : ''}`} onClick={() => setNicho('todos')}>✨ Todos ({Object.keys(GENEROS).length})</button>
        {NICHOS.map((n) => <button key={n.id} className={`chip-filtro ${nicho === n.id ? 'ativo' : ''}`} onClick={() => setNicho(n.id)}>{n.emoji} {n.nome} ({n.generos.length})</button>)}
        <input className="nichos__busca" placeholder="🔎 Buscar formato" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {grupos.map((n) => (
        <section key={n.id} className="nicho">
          <h3 className="secao-titulo">{n.emoji} {n.nome}</h3>
          <div className="formatos">{n.generos.map(cartao)}</div>
        </section>
      ))}
      {!grupos.length && <div className="vazio">Nenhum formato com esse nome.</div>}
    </div>
  );
}

export function CartaoProducao({ p, onEditar }: { p: Producao; onEditar: (id: string) => void }) {
  const f = useFonte();
  const [msg, setMsg] = useState<string | null>(null);
  const g = GENEROS[p.genero];
  const ofertas = f.ofertas.filter((o) => o.producaoId === p.id);
  const media = p.audiencia?.n ? p.audiencia.soma / p.audiencia.n : null;
  const acao = async (fn: () => Promise<string | null>, ok: string) => setMsg((await fn()) || ok);
  return (
    <div className={`cartao-producao status-${p.status}`}>
      <div className="cartao-producao__img">{p.imagem ? <img src={p.imagem} alt="" /> : <span>{g.emoji}</span>}</div>
      <div className="cartao-producao__info">
        <span className="selo-status">{NOME_STATUS[p.status]}</span>
        <strong>{p.titulo || 'Sem título'}</strong>
        <small>{g.nome} · {p.episodios} ep. de {duracaoTexto(p.duracao)}{p.qualidade !== undefined && ` · nota ${p.qualidade}`}</small>
        {p.status === 'vendida' && (f.modo === 'estudio'
          ? <small className="pos">No acervo da {p.comprador} · produção original</small>
          : <small className="pos">Vendida para {p.comprador} · {dinheiro(p.valorEpisodio || 0)}/ep.{media !== null && ` · audiência média ${media.toFixed(1)} pts`}</small>)}
        {p.status === 'oferecida' && <small>{ofertas.length ? `📨 ${ofertas.length} proposta(s)!` : 'Aguardando propostas das emissoras…'}</small>}
        {msg && <small className="dica">{msg}</small>}
      </div>
      <div className="cartao-producao__acoes">
        <button className="botao botao--fantasma" onClick={() => onEditar(p.id)}>{p.status === 'rascunho' ? 'Continuar' : 'Ver'}</button>
        {p.status === 'piloto' && (f.modo === 'estudio'
          ? <button className="botao botao--principal" onClick={() => acao(() => f.oferecer(p.id), 'Lançada! Já está no acervo.')}>📺 Lançar na emissora</button>
          : <button className="botao botao--principal" onClick={() => acao(() => f.oferecer(p.id), 'Oferecida às emissoras!')}>Oferecer às emissoras</button>)}
        {p.status !== 'vendida' && <button className="botao botao--fantasma perigo" onClick={() => { if (confirm(`Apagar "${p.titulo || 'Sem título'}"?`)) acao(() => f.excluir(p.id), 'Apagada.'); }}>Apagar</button>}
      </div>
    </div>
  );
}

function Negociacoes() {
  const f = useFonte();
  const { estado } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  const [folha, setFolha] = useState<ContratoLicenca | null>(null);
  const [espera, setEspera] = useState<string | null>(null);
  const ultimo = estado?.contratosLic?.[0];
  useEffect(() => {
    if (espera && ultimo && ultimo.id !== espera) { setFolha(ultimo); setEspera(null); }
  }, [espera, ultimo]);
  return (
    <div className="publicidade">
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      {f.ofertas.length === 0 && <div className="vazio">Nenhuma proposta no momento. Ofereça seus pilotos às emissoras.</div>}
      <div className="cartoes">
        {f.ofertas.map((o) => (
          <div key={o.id} className="cartao-prog">
            <strong>{o.comprador}</strong>
            <small>quer comprar "{o.titulo}"</small>
            <ul className="lista-dados">
              <li><span>Por episódio</span><b>{dinheiro(o.valorEpisodio)}</b></li>
              <li><span>Episódios</span><b>{o.episodios}</b></li>
              <li><span>Total</span><b className="pos">{dinheiro(o.valorEpisodio * o.episodios)}</b></li>
            </ul>
            <div className="botoes-linha">
              <button className="botao botao--principal" onClick={async () => {
                const antes = ultimo?.id || 'nenhum';
                const erro = await f.aceitar(o.id);
                setMsg(erro || `Vendido para ${o.comprador}!`);
                if (!erro && f.modo === 'single') setEspera(antes);
              }}>Aceitar e assinar</button>
              <button className="botao botao--fantasma" onClick={async () => setMsg((await f.recusar(o.id)) || 'Proposta recusada.')}>Recusar</button>
            </div>
          </div>
        ))}
      </div>
      {folha && <FolhaContrato contrato={folha} animar onFechar={() => setFolha(null)} />}
    </div>
  );
}

interface ItemMural { id: string; titulo: string; genero: GeneroId; status: string; qualidade: number | null; episodios: number; imagem: string | null; dados: { logline?: string }; produtora?: string }

function Mural() {
  const f = useFonte();
  const [itens, setItens] = useState<ItemMural[]>([]);
  useEffect(() => {
    if (f.modo !== 'multi') return;
    supabase.from('producoes').select('id, titulo, genero, status, qualidade, episodios, imagem, dados, dono').neq('status', 'rascunho').order('atualizado_em', { ascending: false }).limit(40)
      .then(async ({ data }) => {
        const lista = (data || []) as (ItemMural & { dono: string })[];
        const donos = [...new Set(lista.map((x) => x.dono))];
        const { data: prods } = donos.length ? await supabase.from('produtoras').select('dono, nome').in('dono', donos) : { data: [] };
        const nomes = Object.fromEntries((prods || []).map((x) => [x.dono, x.nome]));
        setItens(lista.map((x) => ({ ...x, produtora: nomes[x.dono] })));
      });
  }, [f.modo]);
  if (f.modo === 'single') {
    return <div className="vazio">No single player as emissoras robôs avaliam direto os pilotos oferecidos. O mural de pitches com outros jogadores fica no multiplayer.</div>;
  }
  return (
    <div className="cartoes">
      {itens.length === 0 && <div className="vazio">Nenhum piloto no mural ainda.</div>}
      {itens.map((x) => (
        <div key={x.id} className="cartao-prog">
          <div className="cartao-prog__topo"><span className="cartao-prog__emoji">{x.imagem ? <img className="mini-poster" src={x.imagem} alt="" /> : GENEROS[x.genero]?.emoji}</span><span className="selo-status">{NOME_STATUS[x.status as Producao['status']]}</span></div>
          <strong>{x.titulo}</strong>
          <small>{x.produtora || 'Produtora'} · {GENEROS[x.genero]?.nome} · {x.episodios} ep.{x.qualidade !== null && ` · nota ${x.qualidade}`}</small>
          {x.dados?.logline && <p className="dica">{x.dados.logline}</p>}
        </div>
      ))}
    </div>
  );
}

function Financas() {
  const f = useFonte();
  const vendidas = f.producoes.filter((p) => p.status === 'vendida');
  const receita = vendidas.reduce((s, p) => s + (p.valorEpisodio || 0) * p.episodios, 0);
  return (
    <div className="financas">
      <div className="indicadores">
        <div className="indicador"><small>Caixa</small><strong className={(f.produtora?.caixa || 0) < 0 ? 'neg' : ''}>{dinheiro(f.produtora?.caixa || 0)}</strong></div>
        <div className="indicador"><small>Prestígio</small><strong>{f.produtora?.prestigio}</strong></div>
        <div className="indicador"><small>Vendas totais</small><strong className="pos">{dinheiro(receita)}</strong></div>
      </div>
      <p className="dica">O piloto custa 1 episódio. Quando uma emissora compra, você recebe o valor de todos os episódios e paga a produção dos que faltam.{f.modo === 'single' && ' Toda semana há um custo fixo de escritório.'}</p>
    </div>
  );
}

function Painel({ onEditar, onIr }: { onEditar: (id: string) => void; onIr: (s: SecaoProdutora) => void }) {
  const f = useFonte();
  const pr = f.produtora!;
  const conta = (s: Producao['status']) => f.producoes.filter((p) => p.status === s).length;
  return (
    <div className="inicio">
      <section className="destaque" style={{ '--cor-funcao': pr.cor } as React.CSSProperties}>
        <div>
          <small className="destaque__rotulo">{f.modo === 'multi' ? 'Produtora online' : 'Sua produtora'}</small>
          <h2>{pr.nome}</h2>
          <p>Crie programas com roteiro, escale o elenco, produza o piloto e venda para as emissoras.</p>
        </div>
        <LogoEmissora canal={{ nome: pr.nome, cor: pr.cor, logo: pr.logo }} tamanho={72} />
      </section>
      <section className="indicadores indicadores--2">
        <div className="indicador"><small>Caixa</small><strong>{dinheiro(pr.caixa)}</strong></div>
        <div className="indicador"><small>Prestígio</small><strong>{Math.round(pr.prestigio)}</strong><em>estrelas exigem prestígio</em></div>
        <div className="indicador"><small>Rascunhos</small><strong>{conta('rascunho')}</strong></div>
        <div className="indicador"><small>À venda</small><strong>{conta('oferecida') + conta('piloto')}</strong></div>
        <div className="indicador"><small>Vendidas</small><strong>{conta('vendida')}</strong></div>
        <div className="indicador"><small>Propostas</small><strong>{f.ofertas.length}</strong>{f.ofertas.length > 0 && <em>toque em Negociações</em>}</div>
      </section>
      <div className="botoes-linha">
        <button className="botao botao--principal botao--grande" onClick={() => onIr('nova')}>＋ Nova produção</button>
        {f.ofertas.length > 0 && <button className="botao botao--fantasma" onClick={() => onIr('negociacoes')}>📨 Ver {f.ofertas.length} proposta(s)</button>}
      </div>
      <h3 className="secao-titulo">Produções recentes</h3>
      {f.producoes.length === 0 ? <div className="vazio">Nenhuma produção ainda. Comece pela primeira!</div> : (
        <div className="lista-producoes">{f.producoes.slice(0, 5).map((p) => <CartaoProducao key={p.id} p={p} onEditar={onEditar} />)}</div>
      )}
    </div>
  );
}

/** Área da Produtora: a mesma em single e multi (a fonte de dados muda). */
export default function AreaProdutora({ secao, onIr }: { secao: SecaoProdutora; onIr: (s: SecaoProdutora) => void }) {
  const f = useFonte();
  const [editando, setEditando] = useState<string | null>(null);
  if (f.carregando) return <div className="vazio">🎬 Carregando sua produtora…</div>;
  if (!f.produtora) return <FundarProdutora />;
  if (editando) return <EditorProducao id={editando} onVoltar={() => { setEditando(null); f.recarregar(); }} />;

  switch (secao) {
    case 'nova': return <NovaProducao onCriada={setEditando} />;
    case 'producoes': return (
      <div className="lista-producoes">
        {f.producoes.length === 0 && <div className="vazio">Nenhuma produção ainda.</div>}
        {f.producoes.map((p) => <CartaoProducao key={p.id} p={p} onEditar={setEditando} />)}
      </div>
    );
    case 'roteirista': return (
      <div>
        <p className="dica">Contrate um roteirista dentro de uma produção (passo 2 · Roteiro) e ele escreve o piloto para você. Quanto mais talentoso, mais completo e melhor avaliado o roteiro. Você sempre pode editar o texto depois.</p>
        <BuscaTalentos categoria="roteirista" prestigio={f.produtora.prestigio} />
      </div>
    );
    case 'elenco': return <BuscaTalentos categoria="ator" trocarCategoria prestigio={f.produtora.prestigio} />;
    case 'pitches': return <Mural />;
    case 'negociacoes': return <Negociacoes />;
    case 'financas': return <Financas />;
    default: return <Painel onEditar={setEditando} onIr={onIr} />;
  }
}
