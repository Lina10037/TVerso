import NavMovel, { separar } from '../../components/NavMovel';
import { useMobile } from '../../hooks/useMobile';
import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, REGIOES, dinheiro } from '../../jogo/dados';
import { novoJogo } from '../../jogo/motor';
import {
  NOMES_EQUIPE, SALARIO, TECS_REDE, TEC_REDE, alternarCanal, contratarEquipe, custoExpansaoRede, emergencia, expandirRede, fundarRede, garantirRedes,
  licenciarParaCatalogo, minhaRede, mudarPrecoPlano, planosPadrao, CAMPANHAS, lancarCampanha, renovarTitulo, custoRenovarTitulo, pesquisarRede, produzirOriginal, type Rede, type TipoRede,
} from '../../jogo/redes';
import type { GeneroId } from '../../jogo/tipos';
import LogoEmissora, { lerLogo } from '../../components/LogoEmissora';
import TVRede from '../../components/TVRede';

const estrelas = (n: number) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
const CORES = ['#e5484d', '#2f9e44', '#2f7bff', '#7c3aed', '#f59f00', '#0ca678', '#e64980'];

function Fundar({ tipo }: { tipo: TipoRede }) {
  const { estado, substituir } = useJogo();
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(CORES[2]);
  const [regiao, setRegiao] = useState(estado?.regiao || 'rj');
  const [logo, setLogo] = useState<string | undefined>();
  return (
    <div className="fundar">
      <div className="fundar__cab">
        <span className="ao-vivo">● NOVA {tipo === 'cabo' ? 'OPERADORA DE CABO' : 'PLATAFORMA DE STREAMING'}</span>
        <h2>{tipo === 'cabo' ? 'Abra sua operadora' : 'Lance seu streaming'}</h2>
        <p>{tipo === 'cabo'
          ? 'Você leva os canais fechados até a casa das pessoas: rede de cabos, técnicos, atendimento, pacote de canais e preço. Se a rede cai, os canais caem junto.'
          : 'Catálogo de filmes e séries, originais, servidores e suporte. Assinantes ficam pelo catálogo e pela qualidade; um app que trava faz todo mundo cancelar.'}</p>
      </div>
      <div className="fundar__marca">
        <label className="logo-upload">
          <LogoEmissora canal={{ nome: nome || 'Nova', cor, logo }} tamanho={84} />
          <span>{logo ? 'Trocar logo' : 'Enviar logo'}</span>
          <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLogo(await lerLogo(f)); }} />
        </label>
        <div className="fundar__marca-campos">
          <label className="campo"><span>Nome</span><input value={nome} maxLength={24} onChange={(e) => setNome(e.target.value)} placeholder={tipo === 'cabo' ? 'Ex.: Vale Cabo' : 'Ex.: TelaPlay'} /></label>
          <div className="campo"><span>Cor</span><div className="cores">{CORES.map((c) => <button key={c} className={`cor ${c === cor ? 'ativo' : ''}`} style={{ background: c }} onClick={() => setCor(c)} />)}</div></div>
        </div>
      </div>
      {!estado && (
        <label className="campo"><span>Região</span>
          <select value={regiao} onChange={(e) => setRegiao(e.target.value)}>{REGIOES.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>
        </label>
      )}
      <button className="botao botao--principal" disabled={!nome.trim()} onClick={() => {
        const e = estado ? structuredClone(estado) : novoJogo({ nome: `${nome.trim()} TV`, cor, tipo: 'aberta', regiao });
        garantirRedes(e);
        fundarRede(e, tipo, nome.trim(), cor, logo);
        substituir(e);
      }}>{tipo === 'cabo' ? 'Abrir operadora 🛰️' : 'Lançar streaming ▶️'}</button>
    </div>
  );
}

type Aba = 'painel' | 'planos' | 'rede' | 'equipe' | 'avaliacoes' | 'conteudo' | 'pesquisa' | 'concorrencia';

/** Operadora de cabo ou streaming do jogador. */
export default function AreaRede({ tipo, abaInicial = 'painel' }: { tipo: TipoRede; abaInicial?: Aba }) {
  const { estado, agir } = useJogo();
  const [aba, setAba] = useState<Aba>(abaInicial);
  const mobile = useMobile();
  const [msg, setMsg] = useState<string | null>(null);
  const [orc, setOrc] = useState(2_000_000);
  const [generoOriginal, setGeneroOriginal] = useState<GeneroId>('drama');
  const r = minhaRede(estado);
  if (!estado || !r || r.tipo !== tipo) return <Fundar tipo={tipo} />;
  const eq = NOMES_EQUIPE[tipo];
  const agora = estado.dia * 1440 + estado.minuto;
  const ev = r.evento && r.evento.ate > agora ? r.evento : null;
  const fazer = (fn: Parameters<typeof agir>[0], ok?: string) => setMsg(agir(fn) || ok || null);
  const ideal = tipo === 'cabo' ? [r.clientes / 0.008, r.clientes / 0.005] : [r.clientes / 0.02, r.clientes / 0.006];
  const carga = r.clientes / r.capacidade;
  const rivais = (estado.redes || []).filter((x) => x.tipo === tipo && x.id !== r.id);
  const emissoras = estado.canais.filter((c) => c.operadora === r.id);
  const ABAS: [Aba, string][] = [['painel', '📊 Painel'], ['rede', tipo === 'cabo' ? '🛠️ Rede' : '🖧 Servidores'], ['planos', '💳 Planos e marketing'], ['equipe', '👷 Equipe e chamados'], ['avaliacoes', '⭐ Avaliações'],
    ['conteudo', tipo === 'cabo' ? '📺 Pacote de canais' : '🎬 Catálogo'], ['pesquisa', '🔬 Pesquisa'], ['concorrencia', '🏁 Concorrência']];

  return (
    <div className="area-rede">
      <section className="destaque" style={{ background: `linear-gradient(120deg, ${r.cor}33, transparent)` }}>
        <div>
          <small className="destaque__rotulo">{tipo === 'cabo' ? '🛰️ Operadora de cabo' : '▶️ Streaming'}</small>
          <h2>{r.nome}</h2>
          <p><span className="estrelas-ouro">{estrelas(r.avaliacao)}</span> {r.avaliacao.toFixed(1)} · {r.clientes.toFixed(2)} mi de clientes · rede {Math.round(r.qualidade)}% · caixa <b className={r.caixa < 0 ? 'neg' : ''}>{dinheiro(r.caixa)}</b></p>
        </div>
        <LogoEmissora canal={{ nome: r.nome, cor: r.cor, logo: r.logo }} tamanho={64} />
      </section>
      {ev && (
        <div className="alerta alerta--falha">
          <b>{ev.emoji} {ev.titulo}!</b> Sinal {Math.round((1 - ev.severidade) * 100)}% · volta em ~{Math.max(1, ev.ate - agora)} min{tipo === 'cabo' && emissoras.length ? ` · ${emissoras.length} emissora(s) fora do ar para seus clientes` : ''}.
          {!ev.emergencia && <button className="botao botao--principal" onClick={() => fazer(emergencia, 'Equipe de emergência a caminho: o conserto vai levar metade do tempo.')}>🚑 Equipe de emergência · {dinheiro(Math.round(300_000 * estado.pop / 13 / 1000) * 1000)}</button>}
        </div>
      )}
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      {mobile ? <NavMovel atual={aba} onIr={(id) => setAba(id as Aba)} itens={['painel', 'conteudo', 'equipe', 'planos', 'rede', 'avaliacoes', 'pesquisa', 'concorrencia'].map((id) => ({ id, ...separar(ABAS.find(([x]) => x === id)![1]) }))} />
        : <div className="abas abas--rolar">{ABAS.map(([id, n]) => <button key={id} className={`aba ${aba === id ? 'ativo' : ''}`} onClick={() => setAba(id)}>{n}</button>)}</div>}

      {aba === 'painel' && (
        <>
          <TVRede estado={estado} rede={r} />
          <div className="indicadores">
            <div className="indicador"><small>Clientes</small><strong>{r.clientes.toFixed(2)} mi</strong><em>capacidade {r.capacidade.toFixed(2)} mi</em></div>
            <div className="indicador"><small>Avaliação</small><strong>{r.avaliacao.toFixed(1)} ⭐</strong><em>{r.reclamacoes.filter((x) => x.nota <= 2).length} reclamações recentes</em></div>
            <div className="indicador"><small>Chamados na fila</small><strong>{Math.round(r.fila)}</strong><em>{r.chamadosSemana} abertos · {r.resolvidosSemana} resolvidos na semana</em></div>
            <div className="indicador"><small>Mensalidade média</small><strong>R$ {r.preco}</strong><em>ajuste em 💳 Planos</em></div>
            {r.campanha && r.campanha.ate >= estado.dia && <div className="indicador"><small>📣 Campanha</small><strong>{r.campanha.nome}</strong><em>até o dia {r.campanha.ate - estado.dia + 1 > 1 ? `+${r.campanha.ate - estado.dia}` : 'hoje'}</em></div>}
          </div>
          <section className="bloco">
            <h3 className="secao-titulo">📈 Semanas</h3>
            {r.historico.length === 0 ? <div className="vazio">O primeiro fechamento é na segunda-feira.</div> : (
              <ul className="lista-dados">{[...r.historico].reverse().slice(0, 8).map((h) => <li key={h.semana}><span>Semana {h.semana % 100} · {h.clientes.toFixed(2)} mi · {h.avaliacao.toFixed(1)} ⭐</span><b className={h.resultado >= 0 ? 'pos' : 'neg'}>{dinheiro(h.resultado)}</b></li>)}</ul>
            )}
            {Object.keys(r.fin).length > 0 && <ul className="lista-dados">{Object.entries(r.fin).map(([k, v]) => <li key={k}><span>{k}</span><b className={v >= 0 ? 'pos' : 'neg'}>{dinheiro(v)}</b></li>)}</ul>}
          </section>
        </>
      )}

      {aba === 'rede' && (
        <section className="bloco">
          <p className="dica">{tipo === 'cabo' ? 'A rede leva o sinal até as casas. Rede cheia (carga acima de 95%) fica instável e derruba a saúde; técnicos fazem manutenção. A cobertura define quantos bairros podem assinar.' : 'Servidores entregam os vídeos. Com muitos acessos e pouca capacidade, o app trava; engenheiros mantêm tudo estável.'}</p>
          <div className="indicadores">
            <div className="indicador"><small>Saúde da rede</small><strong>{Math.round(r.qualidade)}%</strong><span className="progresso"><i style={{ width: `${r.qualidade}%` }} /></span></div>
            <div className="indicador"><small>Carga</small><strong className={carga > 0.95 ? 'neg' : ''}>{Math.round(carga * 100)}%</strong><em>{r.clientes.toFixed(2)} de {r.capacidade.toFixed(2)} mi</em>
              <button className="botao botao--principal" onClick={() => fazer((e) => expandirRede(e, 'capacidade'), 'Capacidade ampliada em 25%.')}>Ampliar · {dinheiro(custoExpansaoRede(estado, r))}</button></div>
            {tipo === 'cabo' && <div className="indicador"><small>Cobertura da cidade</small><strong>{Math.round(r.cobertura * 100)}%</strong><em>bairros com o seu cabo</em>
              <button className="botao botao--principal" disabled={r.cobertura >= 1} onClick={() => fazer((e) => expandirRede(e, 'cobertura'), 'Cabos chegaram a novos bairros.')}>Levar a mais bairros · {dinheiro(custoExpansaoRede(estado, r))}</button></div>}
          </div>
        </section>
      )}

      {aba === 'planos' && (() => {
        const planos = r.planos || planosPadrao(tipo);
        return (
          <>
            <section className="bloco">
              <h3 className="secao-titulo">💳 Planos de assinatura</h3>
              <p className="dica">Cada cliente escolhe um plano. Preço alto demais espanta, baixo demais deixa dinheiro na mesa. O plano Premium 4K só atrai de verdade com a tecnologia pesquisada.{tipo === 'streaming' ? ' O plano com anúncios ainda rende publicidade.' : ''}</p>
              <div className="planos">
                {planos.map((p) => {
                  const tem = !p.requer || r.pesquisas.includes(p.requer);
                  return (
                    <div key={p.id} className={`plano ${p.id === 'premium' ? 'plano--top' : ''}`}>
                      <strong>{p.nome}</strong>
                      <b className="plano__preco">R$ {p.preco}<small>/mês</small></b>
                      <small>{p.desc}</small>
                      <span className="progresso"><i style={{ width: `${Math.round(p.adesao * 100)}%` }} /></span>
                      <em>{Math.round(p.adesao * 100)}% dos clientes · {(r.clientes * p.adesao).toFixed(2)} mi</em>
                      {!tem && <small className="tec__req">Sem {TEC_REDE[p.requer!].nome}: poucos assinam.</small>}
                      <div className="botoes-linha">
                        <button className="botao botao--fantasma" onClick={() => fazer((e) => mudarPrecoPlano(e, p.id, p.preco - (tipo === 'cabo' ? 10 : 2)))}>−</button>
                        <button className="botao botao--fantasma" onClick={() => fazer((e) => mudarPrecoPlano(e, p.id, p.preco + (tipo === 'cabo' ? 10 : 2)))}>+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="bloco">
              <h3 className="secao-titulo">📣 Marketing</h3>
              {r.campanha && r.campanha.ate >= estado.dia ? <div className="alerta">📣 "{r.campanha.nome}" no ar até o dia {r.campanha.ate - estado.dia === 0 ? 'de hoje' : `+${r.campanha.ate - estado.dia}`}: mais gente procurando assinar.</div> : <p className="dica">Campanhas trazem novos assinantes enquanto estão no ar (pagas com o caixa da rede).</p>}
              <div className="licencas">
                {CAMPANHAS.map((c) => (
                  <div key={c.id} className="licenca">
                    <strong>{c.emoji} {c.nome}</strong>
                    <small>{c.dias} dias · +{Math.round(c.forca * 100)}% de novos clientes</small>
                    <button className="botao botao--principal" disabled={!!(r.campanha && r.campanha.ate >= estado.dia)} onClick={() => fazer((e) => lancarCampanha(e, c.id), `Campanha "${c.nome}" no ar!`)}>Lançar · {dinheiro(Math.round(c.custo * estado.pop / 13 / 1000) * 1000)}</button>
                  </div>
                ))}
              </div>
              <p className="dica">⚖️ {tipo === 'cabo' ? 'A agência reguladora' : 'O Procon'} multa redes com mais de 6 h de falha na semana. Pesquise redundância e mantenha técnicos suficientes.</p>
            </section>
          </>
        );
      })()}

      {aba === 'equipe' && (
        <section className="bloco">
          <p className="dica">{tipo === 'cabo' ? 'Técnicos instalam e consertam (e fazem a rede voltar mais rápido nas falhas). Atendentes resolvem chamados por telefone e chat.' : 'Engenheiros cuidam dos servidores e resolvem falhas. O suporte atende os assinantes.'} Fila grande = avaliação cai e clientes cancelam.</p>
          <div className="indicadores">
            {([['tecnicos', eq.a, eq.ia, ideal[0], SALARIO[tipo][0]], ['atendentes', eq.b, eq.ib, ideal[1], SALARIO[tipo][1]]] as const).map(([k, nome, ic, id, sal]) => (
              <div key={k} className="indicador">
                <small>{ic} {nome}</small><strong className={r[k] < id * 0.8 ? 'neg' : ''}>{r[k]}</strong>
                <em>ideal ~{Math.round(id)} · {dinheiro(sal)}/semana cada</em>
                <div className="botoes-linha">
                  <button className="botao botao--fantasma" onClick={() => fazer((e) => contratarEquipe(e, k, -10))}>−10</button>
                  <button className="botao botao--fantasma" onClick={() => fazer((e) => contratarEquipe(e, k, 10))}>+10</button>
                  <button className="botao botao--fantasma" onClick={() => fazer((e) => contratarEquipe(e, k, 50))}>+50</button>
                </div>
              </div>
            ))}
            <div className="indicador"><small>🎫 Chamados</small><strong>{Math.round(r.fila)} na fila</strong><em>{r.chamadosSemana} abertos e {r.resolvidosSemana} resolvidos nesta semana</em></div>
          </div>
        </section>
      )}

      {aba === 'avaliacoes' && (
        <section className="bloco">
          <h3 className="secao-titulo">⭐ {r.avaliacao.toFixed(1)} · o que os clientes dizem</h3>
          {r.reclamacoes.length === 0 && <div className="vazio">Nenhuma avaliação ainda.</div>}
          <div className="licencas">
            {r.reclamacoes.map((x) => (
              <div key={x.id} className={`licenca avaliacao nota${x.nota}`}>
                <span className="estrelas-ouro">{estrelas(x.nota)}</span>
                <strong>{x.nome}</strong>
                <small>"{x.texto}"</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {aba === 'conteudo' && tipo === 'cabo' && (
        <section className="bloco">
          <p className="dica">Canais no pacote atraem clientes (popularidade), mas cada um cobra por assinante. Emissoras de jogadores e da região transmitidas por você aparecem aqui. Se a rede vai mal, canais podem desistir do contrato.</p>
          <div className="licencas">
            {r.pacote.map((k) => (
              <div key={k.id} className="licenca">
                <strong>{k.emissora ? '📡' : '📺'} {k.nome}</strong>
                <small>{k.nicho} · popularidade {k.popularidade} · {k.custo ? `R$ ${k.custo}/assinante por mês` : 'sem custo'}</small>
                {k.emissora ? <em className="selo-mini">emissora</em> : <button className={`botao ${k.incluido ? 'botao--principal' : 'botao--fantasma'}`} onClick={() => fazer((e) => alternarCanal(e, k.id))}>{k.incluido ? '✅ No pacote' : 'Fora do pacote'}</button>}
              </div>
            ))}
          </div>
          {emissoras.length > 0 && <p className="dica">Emissoras transmitidas: {emissoras.map((c) => c.nome).join(', ')}.</p>}
        </section>
      )}

      {aba === 'conteudo' && tipo === 'streaming' && (
        <section className="catalogo">
          {r.top && r.top.length > 0 && (
            <div className="bloco">
              <h3 className="secao-titulo">🔟 Top 10 da semana</h3>
              <ol className="top10">{r.top.map((t, i) => <li key={t.titulo}><b>{i + 1}</b><span>{t.titulo}</span><small>{t.views.toLocaleString('pt-BR')} views</small></li>)}</ol>
            </div>
          )}
          {r.catalogo.some((t) => !t.original && t.ate >= estado.dia && t.ate - estado.dia <= 14) && (
            <div className="bloco">
              <h3 className="secao-titulo">⏳ Saindo do catálogo</h3>
              <div className="licencas">
                {r.catalogo.filter((t) => !t.original && t.ate >= estado.dia && t.ate - estado.dia <= 14).map((t) => (
                  <div key={t.id} className="licenca">
                    <strong>{GENEROS[t.genero].emoji} {t.titulo}</strong><small>sai em {t.ate - estado.dia} dia(s) · nota {t.qualidade}</small>
                    <button className="botao botao--principal" onClick={() => fazer((e) => renovarTitulo(e, t.id), `"${t.titulo}" renovado por 90 dias.`)}>Renovar 90 dias · {dinheiro(custoRenovarTitulo(estado, t))}</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {([['🔥 Em alta', r.catalogo.filter((x) => x.ate >= estado.dia).sort((a, b) => b.qualidade - a.qualidade).slice(0, 12)], ['⭐ Originais', r.catalogo.filter((x) => x.original)], ['🆕 Adicionados', r.catalogo.slice(0, 12)]] as const).map(([titulo, lista]) => lista.length > 0 && (
            <div key={titulo} className="catalogo__fileira">
              <h3>{titulo}</h3>
              <div className="catalogo__linha">
                {lista.map((t) => (
                  <div key={t.id} className="catalogo__poster" style={{ background: `linear-gradient(160deg, hsl(${(t.titulo.length * 47) % 360} 55% 35%), #0b0f1a)` }}>
                    <span>{GENEROS[t.genero].emoji}</span>
                    <b>{t.titulo}</b>
                    <small>{t.original ? 'ORIGINAL · ' : ''}nota {t.qualidade}{!t.original ? ` · até ${new Date(t.ate * 86400000).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}` : ''}</small>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="bloco">
            <h3 className="secao-titulo">➕ Licenciar do mercado (180 dias)</h3>
            <div className="licencas">
              {estado.mercado.map((id) => estado.programas[id]).filter((p) => p && p.formato !== 'casa').slice(0, 12).map((p) => (
                <div key={p.id} className="licenca">
                  <strong>{GENEROS[p.genero].emoji} {p.titulo}</strong><small>nota {p.qualidade} · {dinheiro(Math.round(p.preco * 0.6 / 1000) * 1000)}</small>
                  <button className="botao botao--fantasma" onClick={() => fazer((e) => licenciarParaCatalogo(e, p.id), `"${p.titulo}" entrou no catálogo.`)}>Licenciar</button>
                </div>
              ))}
            </div>
          </div>
          <div className="bloco">
            <h3 className="secao-titulo">🎬 Produzir original</h3>
            <div className="botoes-linha">
              <select value={generoOriginal} onChange={(e) => setGeneroOriginal(e.target.value as GeneroId)}>
                {Object.values(GENEROS).filter((g) => g.formato !== 'casa').map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.nome}</option>)}
              </select>
              <input type="range" min={500_000} max={20_000_000} step={500_000} value={orc} onChange={(e) => setOrc(Number(e.target.value))} />
              <b>{dinheiro(orc)}</b>
              <button className="botao botao--principal" onClick={() => fazer((e) => produzirOriginal(e, generoOriginal, orc), 'Original lançado no catálogo!')}>Produzir</button>
            </div>
            <small className="dica">Quanto maior o orçamento, maior a nota. Originais ficam para sempre no catálogo.</small>
          </div>
        </section>
      )}

      {aba === 'pesquisa' && (
        <section className="bloco">
          {r.pesquisando && <div className="alerta">🔬 Pesquisando {TEC_REDE[r.pesquisando.id].nome}: {Math.floor(r.pesquisando.pontos)}/{TEC_REDE[r.pesquisando.id].pontos} pontos (a equipe técnica gera pontos toda hora).</div>}
          <div className="tecnologias">
            {TECS_REDE.filter((t) => t.tipo === 'ambos' || t.tipo === tipo).map((t) => {
              const feita = r.pesquisas.includes(t.id);
              const pode = !feita && !r.pesquisando && t.requer.every((x) => r.pesquisas.includes(x));
              return (
                <div key={t.id} className={`tec ${feita ? 'feita' : r.pesquisando?.id === t.id ? 'andamento' : pode ? 'pode' : 'travada'}`}>
                  <span className="tec__emoji">{t.emoji}</span><strong>{t.nome}</strong><small>{t.desc}</small>
                  {t.requer.length > 0 && !feita && <small className="tec__req">Requer: {t.requer.map((x) => TEC_REDE[x].nome).join(', ')}</small>}
                  {feita ? <em className="selo-mini">✅ concluída</em> : <button className="botao botao--principal" disabled={!pode} onClick={() => fazer((e) => pesquisarRede(e, t.id))}>Pesquisar · {dinheiro(Math.round(t.custo * estado.pop / 13 / 1000) * 1000)}</button>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {aba === 'concorrencia' && (
        <section className="bloco">
          <div className="ranking">
            {[r, ...rivais].sort((a, b) => b.clientes - a.clientes).map((x: Rede, i) => (
              <div key={x.id} className={`ranking__linha ${x.jogador ? 'eu' : ''}`}>
                <b className="ranking__pos">{i + 1}º</b>
                <LogoEmissora canal={{ nome: x.nome, cor: x.cor, logo: x.logo }} tamanho={32} />
                <span className="ranking__nome"><strong>{x.nome}{x.jogador ? ' (você)' : ''}</strong><small>{x.clientes.toFixed(2)} mi · {x.avaliacao.toFixed(1)} ⭐ · R$ {x.preco}/mês · rede {Math.round(x.qualidade)}%{x.evento && x.evento.ate > agora ? ` · ${x.evento.emoji} em falha` : ''}</small></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
