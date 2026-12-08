import { useEffect, useRef, useState } from 'react';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { duracaoTexto } from '../../jogo/tempo';
import {
  ESPECIALIDADE_DO_GENERO, NOME_STATUS, avaliar, custoEpisodio, gerarRoteiro, palavras, respostaTalento, type Personagem, type Producao,
} from '../../jogo/producao';
import { porId, type CategoriaTalento, type Talento } from '../../jogo/talentos';
import { lerLogo } from '../../components/LogoEmissora';
import BuscaTalentos, { CartaoTalento } from './BuscaTalentos';
import { useFonte } from './fonte';

const PASSOS = ['Ideia', 'Roteiro', 'Ficha técnica', 'Elenco e equipe', 'Orçamento e piloto'];

interface Escolha { categoria: CategoriaTalento; alvo: 'diretor' | 'roteirista' | string }

/** Criação de uma produção, passo a passo. */
export default function EditorProducao({ id, onVoltar }: { id: string; onVoltar: () => void }) {
  const f = useFonte();
  const original = f.producoes.find((x) => x.id === id);
  const [p, setP] = useState<Producao | null>(original ? structuredClone(original) : null);
  const [passo, setPasso] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [salvando, setSalvando] = useState(false);
  const alterado = useRef(false);

  useEffect(() => {
    if (!p && original) setP(structuredClone(original));
  }, [original, p]);

  // salva sozinho 2 s depois da última alteração
  useEffect(() => {
    if (!p || !alterado.current || p.status !== 'rascunho') return;
    const t = window.setTimeout(() => { alterado.current = false; f.salvar(p); }, 2000);
    return () => window.clearTimeout(t);
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <div className="vazio">Carregando produção…</div>;
  const editavel = p.status === 'rascunho';
  const g = GENEROS[p.genero];
  const av = avaliar(p);
  const custo = custoEpisodio(p);
  const prestigio = f.produtora?.prestigio || 0;

  const mudar = (parcial: Partial<Producao>) => {
    if (!editavel) return;
    alterado.current = true;
    setP({ ...p, ...parcial });
  };
  const mudarPers = (i: number, parcial: Partial<Personagem>) => mudar({ personagens: p.personagens.map((c, j) => (j === i ? { ...c, ...parcial } : c)) });
  const salvarAgora = async () => {
    if (!editavel) return null;
    setSalvando(true);
    alterado.current = false;
    const erro = await f.salvar(p);
    setSalvando(false);
    return erro;
  };
  const sair = async () => { await salvarAgora(); onVoltar(); };

  const contratar = (t: Talento) => {
    if (!escolha) return;
    const r = respostaTalento(t, f.contratados?.includes(t.id) ? 100 : prestigio);
    setMsg(r.motivo);
    let caches = p.caches;
    if (f.contratados?.includes(t.id)) {
      caches = { ...(p.caches || {}), [t.id]: 0 };
      setMsg(`${t.nome} é do elenco fixo da emissora: não cobra cachê por episódio.`);
    } else if (r.contra) {
      if (!window.confirm(`${r.motivo}\n\nAceitar a contraproposta?`)) return;
      caches = { ...(p.caches || {}), [t.id]: r.contra };
      setMsg(`Fechado! ${t.nome} entra por ${dinheiro(r.contra)} por episódio.`);
    } else if (!r.aceita) return;
    if (escolha.alvo === 'diretor') mudar({ diretorId: t.id, caches });
    else if (escolha.alvo === 'roteirista') mudar({ roteiristaId: t.id, caches });
    else mudar({ caches, personagens: p.personagens.map((c) => (c.id === escolha.alvo ? { ...c, atorId: t.id } : c)) });
    setEscolha(null);
  };

  const produzir = async () => {
    const erro = await salvarAgora();
    if (erro) return setMsg(erro);
    const e2 = await f.produzirPiloto(p.id);
    setMsg(e2 || (f.modo === 'estudio' ? '🎬 Piloto produzido! Agora lance na sua emissora.' : '🎬 Piloto produzido! Agora ofereça às emissoras.'));
    if (!e2) onVoltar();
  };

  const talentoCard = (tid: string | undefined, alvo: Escolha['alvo'], categoria: CategoriaTalento, rotulo: string) => {
    const t = tid ? porId(tid) : null;
    return t ? (
      <CartaoTalento t={t} acao={editavel && <button className="botao botao--fantasma" onClick={() => setEscolha({ categoria, alvo })}>Trocar</button>} />
    ) : (
      <button className="botao botao--fantasma vaga" disabled={!editavel} onClick={() => setEscolha({ categoria, alvo })}>＋ Contratar {rotulo}</button>
    );
  };

  return (
    <div className="editor">
      <div className="editor__topo">
        <button className="botao botao--fantasma" onClick={sair}>← Voltar</button>
        <div className="editor__titulo">
          <small>{g.emoji} {g.nome} · {NOME_STATUS[p.status]}</small>
          <h2>{p.titulo || 'Nova produção'}</h2>
        </div>
        <div className="editor__nota" title="Nota técnica estimada">
          <small>Nota estimada</small>
          <strong>{p.qualidade ?? av.qualidade}</strong>
        </div>
      </div>

      <div className="passos-nav">
        {PASSOS.map((nome, i) => (
          <button key={nome} className={`passo-nav ${i === passo ? 'ativo' : ''}`} onClick={() => { salvarAgora(); setPasso(i); }}>
            <b>{i + 1}</b>{nome}
          </button>
        ))}
      </div>

      {!editavel && <div className="alerta alerta--info">O piloto já foi produzido: a produção não pode mais ser editada.</div>}
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      {passo === 0 && (
        <section className="bloco editor__secao">
          <label className="campo"><span>Título</span><input value={p.titulo} maxLength={80} disabled={!editavel} onChange={(e) => mudar({ titulo: e.target.value })} placeholder="Ex.: Distrito Sombra" /></label>
          <label className="campo"><span>Formato</span>
            <select value={p.genero} disabled={!editavel} onChange={(e) => {
              const ng = GENEROS[e.target.value as keyof typeof GENEROS];
              mudar({ genero: ng.id, duracao: ng.duracao[0], classificacao: ng.classificacao[0], episodios: ng.formato === 'filme' ? 1 : Math.max(p.episodios, 6) });
            }}>
              {Object.values(GENEROS).map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.nome}</option>)}
            </select>
          </label>
          <label className="campo"><span>Logline (a história em uma frase)</span><input value={p.logline} maxLength={160} disabled={!editavel} onChange={(e) => mudar({ logline: e.target.value })} placeholder="Uma detetive descobre que o assassino é da própria família." /></label>
          <label className="campo"><span>Sinopse ({palavras(p.sinopse)} palavras; recomendado 25+)</span><textarea rows={6} value={p.sinopse} disabled={!editavel} onChange={(e) => mudar({ sinopse: e.target.value })} placeholder="Conte o começo, o conflito e o que o público vai acompanhar ao longo dos episódios." /></label>
          <label className="campo"><span>Classificação indicativa</span>
            <select value={p.classificacao} disabled={!editavel} onChange={(e) => mudar({ classificacao: Number(e.target.value) })}>
              {[0, 10, 12, 14, 16, 18].map((c) => <option key={c} value={c}>{c === 0 ? 'Livre' : `${c} anos`}</option>)}
            </select>
          </label>
          <div className="campo">
            <span>Imagem / pôster (opcional, aparece no mural e na TV)</span>
            <div className="poster">
              {p.imagem ? <img src={p.imagem} alt="" /> : <span>{g.emoji}</span>}
              {editavel && (
                <label className="botao botao--fantasma">
                  {p.imagem ? 'Trocar imagem' : 'Enviar imagem'}
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const a = e.target.files?.[0]; if (a) { try { mudar({ imagem: await lerLogo(a) }); } catch (err) { setMsg((err as Error).message); } } }} />
                </label>
              )}
            </div>
          </div>
        </section>
      )}

      {passo === 1 && (
        <section className="bloco editor__secao">
          <p className="dica">O roteiro é o coração do TVerso: críticos e público avaliam o texto, não um vídeo. Escreva o piloto com cenas, ações e falas, ou contrate um roteirista que escreve para você.</p>
          <div className="roteirista">
            <strong>✍️ Roteirista (opcional)</strong>
            {talentoCard(p.roteiristaId, 'roteirista', 'roteirista', 'roteirista')}
            {p.roteiristaId && editavel && (
              <button className="botao botao--principal" onClick={() => {
                const t = porId(p.roteiristaId!);
                if (t) { mudar({ roteiro: gerarRoteiro(p, t), roteiroAuto: true }); setMsg(`${t.nome} entregou o roteiro do piloto. Você pode editar à vontade.`); }
              }}>✨ Encomendar roteiro ao roteirista</button>
            )}
          </div>
          <label className="campo">
            <span>Roteiro do episódio piloto · {palavras(p.roteiro)} palavras {p.roteiroAuto && '· escrito pelo roteirista'}</span>
            <textarea className="roteiro" rows={18} value={p.roteiro} disabled={!editavel} onChange={(e) => mudar({ roteiro: e.target.value, roteiroAuto: false })}
              placeholder={'CENA 1 — INT. DELEGACIA — NOITE\nLARA entra encharcada de chuva...\nLARA: Eu sei quem foi.\n'} />
          </label>
        </section>
      )}

      {passo === 2 && (
        <section className="bloco editor__secao">
          <div className="campo">
            <span>Cenários</span>
            {p.cenarios.map((c, i) => (
              <div key={i} className="linha-input">
                <input value={c} disabled={!editavel} onChange={(e) => mudar({ cenarios: p.cenarios.map((x, j) => (j === i ? e.target.value : x)) })} placeholder="Ex.: Delegacia (estúdio)" />
                {editavel && p.cenarios.length > 1 && <button className="botao botao--fantasma" onClick={() => mudar({ cenarios: p.cenarios.filter((_, j) => j !== i) })}>✕</button>}
              </div>
            ))}
            {editavel && p.cenarios.length < 8 && <button className="botao botao--fantasma" onClick={() => mudar({ cenarios: [...p.cenarios, ''] })}>＋ Cenário</button>}
          </div>
          <label className="campo"><span>Duração do episódio: {duracaoTexto(p.duracao)} (formato {g.nome}: {g.duracao[0]}–{g.duracao[1]} min)</span>
            <input type="range" min={g.duracao[0]} max={g.duracao[1]} value={p.duracao} disabled={!editavel} onChange={(e) => mudar({ duracao: Number(e.target.value) })} />
          </label>
          {g.formato !== 'filme' && (
            <label className="campo"><span>Episódios na temporada: {p.episodios}</span>
              <input type="range" min={1} max={g.id === 'novela' ? 120 : 40} value={p.episodios} disabled={!editavel} onChange={(e) => mudar({ episodios: Number(e.target.value) })} />
            </label>
          )}
          <div className="campo"><span>Efeitos, figurino e trilha</span>
            <div className="tipos">
              {([1, 2, 3] as const).map((n) => (
                <button key={n} className={`tipo ${p.efeitos === n ? 'ativo' : ''}`} disabled={!editavel} onClick={() => mudar({ efeitos: n })}>
                  <strong>{['', 'Simples', 'Caprichado', 'Superprodução'][n]}</strong><small>{dinheiro([0, 20000, 70000, 160000][n])}/episódio</small>
                </button>
              ))}
            </div>
          </div>
          <label className="campo"><span>Dias de gravação externa por episódio: {p.locacoes}</span>
            <input type="range" min={0} max={5} value={p.locacoes} disabled={!editavel} onChange={(e) => mudar({ locacoes: Number(e.target.value) })} />
          </label>
        </section>
      )}

      {passo === 3 && (
        <section className="bloco editor__secao">
          <div className="campo"><span>📣 Direção</span>{talentoCard(p.diretorId, 'diretor', 'diretor', 'diretor(a)')}</div>
          <div className="campo">
            <span>🎭 Personagens e elenco (especialidade ideal: {ESPECIALIDADE_DO_GENERO[p.genero]})</span>
            {p.personagens.map((c, i) => (
              <div key={c.id} className="personagem">
                <div className="linha-input">
                  <input value={c.nome} disabled={!editavel} placeholder="Nome do personagem" onChange={(e) => mudarPers(i, { nome: e.target.value })} />
                  <label className="check"><input type="checkbox" checked={c.principal} disabled={!editavel} onChange={(e) => mudarPers(i, { principal: e.target.checked })} /> principal</label>
                  {editavel && <button className="botao botao--fantasma" onClick={() => mudar({ personagens: p.personagens.filter((_, j) => j !== i) })}>✕</button>}
                </div>
                <input value={c.descricao} disabled={!editavel} placeholder="Quem é esse personagem?" onChange={(e) => mudarPers(i, { descricao: e.target.value })} />
                {talentoCard(c.atorId, c.id, 'ator', 'ator/atriz')}
              </div>
            ))}
            {editavel && p.personagens.length < 12 && (
              <button className="botao botao--fantasma" onClick={() => mudar({ personagens: [...p.personagens, { id: `${p.id}-c${Date.now()}`, nome: '', descricao: '', principal: false }] })}>＋ Personagem</button>
            )}
          </div>
        </section>
      )}

      {passo === 4 && (
        <section className="bloco editor__secao">
          <h3 className="secao-titulo">Nota técnica estimada: {av.qualidade}/100</h3>
          <div className="avaliacao">
            {av.partes.map((x) => (
              <div key={x.nome} className="avaliacao__linha">
                <span>{x.nome}</span>
                <span className="progresso"><i style={{ width: `${(x.pontos / x.max) * 100}%` }} /></span>
                <b>{x.pontos}/{x.max}</b>
                <small>{x.dica}</small>
              </div>
            ))}
          </div>
          <ul className="lista-dados">
            <li><span>Custo por episódio</span><b>{dinheiro(p.custoEpisodio ?? custo)}</b></li>
            <li><span>Episódios</span><b>{p.episodios}</b></li>
            <li><span>Custo da temporada</span><b>{dinheiro((p.custoEpisodio ?? custo) * p.episodios)}</b></li>
            <li><span>Piloto (paga agora)</span><b>{dinheiro(p.custoEpisodio ?? custo)}</b></li>
            <li><span>{f.modo === 'estudio' ? 'Caixa da emissora' : 'Caixa da produtora'}</span><b>{dinheiro(f.produtora?.caixa || 0)}</b></li>
          </ul>
          <p className="dica">{f.modo === 'estudio'
            ? 'O piloto custa 1 episódio. Ao lançar na emissora você paga os episódios que faltam (programas da casa pagam a cada exibição) e ele vai direto para o seu acervo.'
            : 'O piloto custa 1 episódio. Os outros episódios só são pagos quando uma emissora comprar a série, e o valor da venda entra na mesma hora.'}</p>
          {editavel ? (
            <button className="botao botao--principal botao--grande" onClick={produzir}>🎬 Produzir episódio piloto · {dinheiro(custo)}</button>
          ) : (
            <div className="alerta alerta--info">Status: {NOME_STATUS[p.status]}{p.comprador ? ` · comprada pela ${p.comprador}` : ''}</div>
          )}
        </section>
      )}

      <div className="editor__rodape">
        <button className="botao botao--fantasma" disabled={passo === 0} onClick={() => { salvarAgora(); setPasso(passo - 1); }}>← Anterior</button>
        {editavel && <span className="dica">{salvando ? 'Salvando…' : 'Salvo automaticamente'}</span>}
        <button className="botao botao--principal" disabled={passo === PASSOS.length - 1} onClick={() => { salvarAgora(); setPasso(passo + 1); }}>Próximo →</button>
      </div>

      {escolha && (
        <div className="modal" onClick={() => setEscolha(null)}>
          <div className="modal__caixa modal__caixa--lista modal__caixa--largo" onClick={(e) => e.stopPropagation()}>
            <div className="modal__cab">
              <h2>Contratar {escolha.categoria === 'ator' ? 'elenco' : escolha.categoria}</h2>
              <button className="fechar" onClick={() => setEscolha(null)}>✕</button>
            </div>
            {msg && <div className="alerta">{msg}</div>}
            <BuscaTalentos categoria={escolha.categoria} especialidadeInicial={escolha.categoria === 'roteirista' ? undefined : ESPECIALIDADE_DO_GENERO[p.genero]} onEscolher={contratar} prestigio={prestigio} />
          </div>
        </div>
      )}
    </div>
  );
}
