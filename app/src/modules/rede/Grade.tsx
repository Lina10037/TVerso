import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { DIAS, DIAS_LONGO, FAIXAS, GENEROS, dinheiro, faixaDaHora } from '../../jogo/dados';
import { ANUNCIO, SPOTS, TELEVENDAS, idChamada, minutosDe, segundosDe, segundosTexto, type Anuncio } from '../../jogo/anuncios';
import {
  DIA_MIN, adicionarAnuncio, ajustarEpisodios, conteudoSlot, sessaoSugerida, adicionarIntervalo, colocarAnuncios, colocarPrograma, copiarDia, diaSemana, duracaoSlot, encaixe,
  horasDoSlot, jogadorDe, limparDia, limparHora, linhaDoDia, montarGradeAuto, moverIntervalo, ocupadaPor, removerAnuncio,
  removerIntervalo, violaClassificacao,
} from '../../jogo/motor';
import { duracaoTexto, hhmm } from '../../jogo/tempo';
import type { Slot } from '../../jogo/tipos';
import Fundar from './Fundar';
import Pauta from './Pauta';
import { avaliarPauta, codigoEdicao, diaDaGrade, ehAoVivo, ehProprio, tipoDePauta } from '../../jogo/pauta';
import { destaquesDaEdicao } from '../../jogo/roteiro';

function Estrelas({ n }: { n: number }) {
  const cheias = Math.round(n);
  return <span className="estrelas">{'★'.repeat(cheias)}<span>{'★'.repeat(5 - cheias)}</span></span>;
}

type Modal =
  | { tipo: 'programa'; hora: number }
  | { tipo: 'intervalos'; hora: number }
  | { tipo: 'pauta'; hora: number }
  | { tipo: 'anuncio'; hora: number; intervalo?: number };

/** Grade semanal: 24 horas por dia. Em cada hora entra um programa (com intervalos) ou uma hora de anúncios. */
export default function Grade() {
  const { estado, agir } = useJogo();
  const [dia, setDia] = useState(() => (estado ? diaSemana(estado) : 0));
  const [modal, setModal] = useState<Modal | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [comIntervalos, setComIntervalos] = useState(true);
  if (!estado) return <Fundar />;

  const eu = jogadorDe(estado);
  const hoje = diaSemana(estado);
  const linha = linhaDoDia(estado, eu, dia);
  const agora = dia === hoje ? estado.minuto : -1;
  const minAnuncio = linha.filter((x) => x.tipo === 'intervalo').reduce((t, x) => t + x.fim - x.ini, 0);
  const minProg = linha.filter((x) => x.tipo === 'prog').reduce((t, x) => t + x.fim - x.ini, 0);
  const fazer = (acao: Parameters<typeof agir>[0], ok?: string) => { const erro = agir(acao); setMsg(erro || ok || null); return erro; };
  const slotAberto = modal ? eu.grade[dia][modal.hora] : null;

  const corTrecho = (t: string) => (t === 'prog' ? '#2f7bff' : t === 'intervalo' ? '#f5c451' : '#2a3348');

  // ---------- linhas da grade ----------
  const linhas = Array.from({ length: 24 }, (_, h) => {
    const slot = eu.grade[dia][h];
    const dono = slot ? null : ocupadaPor(estado, eu, dia, h);
    const noAr = agora >= h * 60 && agora < (h + 1) * 60;
    if (dono !== null) {
      const s = eu.grade[dia][dono]!;
      const p = s.tipo === 'programa' ? estado.programas[s.p] : null;
      return (
        <div key={h} className={`hora-grade hora-grade--cont ${noAr ? 'agora' : ''}`}>
          <b className="hora-grade__h">{hhmm(h * 60)}</b>
          <span className="hora-grade__cont">↳ {p ? `"${p.titulo}" continua` : 'anúncios continuam'} até {hhmm(dono * 60 + duracaoSlot(estado, s))}</span>
        </div>
      );
    }
    if (!slot) {
      return (
        <div key={h} className={`hora-grade hora-grade--vazia ${noAr ? 'agora' : ''} ${h >= 18 && h <= 22 ? 'nobre' : ''}`}>
          <b className="hora-grade__h">{hhmm(h * 60)}{h >= 18 && h <= 22 && <i>nobre</i>}</b>
          <div className="hora-grade__vazia">
            <button onClick={() => { setMsg(null); setModal({ tipo: 'programa', hora: h }); }}>＋ Programa</button>
            <button onClick={() => fazer((e) => colocarAnuncios(e, jogadorDe(e), dia, h))}>＋ Hora de anúncios</button>
          </div>
        </div>
      );
    }
    const fim = h * 60 + duracaoSlot(estado, slot);
    if (slot.tipo === 'anuncios') {
      const seg = segundosDe(slot.anuncios);
      return (
        <div key={h} className={`hora-grade hora-grade--anuncios ${noAr ? 'agora' : ''}`}>
          <b className="hora-grade__h">{hhmm(h * 60)}<small>até {hhmm(fim)}</small></b>
          <div className="hora-grade__corpo">
            <strong>📺 Hora de anúncios <small>· {slot.anuncios.length} blocos · {segundosTexto(seg)} de 60 min</small></strong>
            <span className="progresso"><i style={{ width: `${Math.min(100, (seg / 3600) * 100)}%` }} /></span>
            <div className="blocos">
              {slot.anuncios.map((id, i) => {
                const a = ANUNCIO[id];
                return a ? (
                  <span key={i} className={`bloco-anuncio ${a.tipo}`} title={`${a.anunciante}: ${a.produto}`}>
                    {a.emoji} {nomeAn(a)} <small>{segundosTexto(a.segundos)}</small>
                    <button onClick={() => fazer((e) => removerAnuncio(jogadorDe(e), dia, h, i))}>✕</button>
                  </span>
                ) : null;
              })}
              <button className="bloco-novo" onClick={() => { setMsg(null); setModal({ tipo: 'anuncio', hora: h }); }}>＋ bloco</button>
            </div>
          </div>
          <div className="hora-grade__ctrl"><button title="Liberar esta hora" onClick={() => fazer((e) => limparHora(jogadorDe(e), dia, h))}>✕</button></div>
        </div>
      );
    }
    const p = estado.programas[slot.p];
    const item = eu.acervo.find((x) => x.programaId === slot.p);
    if (!p || !item) return null;
    const g = GENEROS[p.genero];
    const minAn = slot.intervalos.reduce((t, x) => t + minutosDe(x.anuncios), 0);
    const sobra = horasDoSlot(estado, slot) * 60 - duracaoSlot(estado, slot);
    return (
      <div key={h} className={`hora-grade hora-grade--prog ${noAr ? 'agora' : ''}`}>
        <b className="hora-grade__h">{hhmm(h * 60)}<small>até {hhmm(fim)}</small></b>
        <div className="hora-grade__corpo">
          <div className="hora-grade__prog">
            <span className="faixa__emoji">{p.producaoId ? '⭐' : g.emoji}</span>
            <span className="bloco-grade__txt">
              <strong>{p.titulo}{noAr && <em className="no-ar">● NO AR</em>}</strong>
              <small>
                {g.nome} · conteúdo {duracaoTexto(conteudoSlot(estado, slot))} + {minAn} min de anúncios · Q{p.qualidade}
                {p.formato === 'filme' && ` · ${item.restantes} exib.`}
                {p.formato === 'casa' && ` · ${dinheiro(p.preco)}/exib.`}
                {sobra >= 3 && ` · ${sobra} min livres no fim`}
              </small>
            </span>
            {violaClassificacao(eu, p, h) ? <em className="multa">⚠️ multa</em> : <Estrelas n={encaixe(estado, eu, p, item, h)} />}
          </div>
          {ehAoVivo(p) && (
            <div className="edicao-ao-vivo">
              <b>🔴 Ao vivo · Edição {codigoEdicao(estado, p, item)}</b>
              <small>{destaquesDaEdicao(p, codigoEdicao(estado, p, item)).join(' · ')}</small>
            </div>
          )}
          {p.formato === 'serie' && !ehAoVivo(p) && (() => {
            const n = slot.eps || 1;
            const primeiro = slot.ep || item.episodio;
            return (
              <div className="episodios">
                <label>🎞️ Episódio
                  <select value={slot.ep ?? 0} onChange={(ev) => fazer((e) => ajustarEpisodios(e, jogadorDe(e), dia, h, { ep: Number(ev.target.value) || null }))}>
                    <option value={0}>Próximo da sequência (ep. {item.episodio})</option>
                    {Array.from({ length: p.episodios }, (_, i) => i + 1).map((k) => <option key={k} value={k}>Ep. {k}{k < item.episodio ? ' (reprise)' : ''}</option>)}
                  </select>
                </label>
                <span className="episodios__seguidos">
                  <button disabled={n <= 1} onClick={() => fazer((e) => ajustarEpisodios(e, jogadorDe(e), dia, h, { eps: n - 1 }))}>−</button>
                  <b>{n === 1 ? '1 episódio' : n === 2 ? 'Sessão dupla' : n === 3 ? 'Sessão tripla' : `Maratona ${n} eps`}</b>
                  <button disabled={n >= 6} onClick={() => fazer((e) => ajustarEpisodios(e, jogadorDe(e), dia, h, { eps: n + 1 }))}>＋</button>
                </span>
                <small>{n > 1 ? `eps. ${primeiro}–${Math.min(p.episodios, primeiro + n - 1)} de ${p.episodios}` : `ep. ${primeiro} de ${p.episodios}`}</small>
              </div>
            );
          })()}
          {tipoDePauta(p) && !ehProprio(estado, eu, p) && (() => {
            const r = avaliarPauta(estado, eu, slot, p, h, diaDaGrade(estado, dia));
            return <small className="pauta-chip pauta-chip--terceiro">🎬 Conteúdo da produtora{p.fonte ? ` ${p.fonte}` : ''}: {r.itens.map((x) => `${x.emoji} ${x.texto}`).join(' · ') || 'definido por ela'}</small>;
          })()}
          {tipoDePauta(p) && ehProprio(estado, eu, p) && (() => {
            const t = tipoDePauta(p);
            const pa = slot.pauta;
            const valida = pa && (t !== 'jornal' || pa.dia === diaDaGrade(estado, dia));
            return (
              <button className={`pauta-chip ${valida ? 'ok' : ''}`} onClick={() => { setMsg(null); setModal({ tipo: 'pauta', hora: h }); }}>
                {t === 'jornal' ? '📰' : t === 'bloco' ? '🎈' : '🎬'}{' '}
                {valida
                  ? t === 'jornal' ? `Pauta editada: ${pa!.itens.length} notícias` : t === 'bloco' ? `${pa!.itens.length} desenhos no bloco` : `${pa!.itens.filter((x) => x.startsWith('q:')).length} quadros${pa!.itens.some((x) => x.startsWith('t:')) ? ' + convidado' : ''}`
                  : t === 'jornal' ? 'Pauta automática · toque para escolher as notícias' : t === 'bloco' ? 'Sem desenhos · toque para montar o bloco' : 'Escolher quadros e convidado'}
              </button>
            );
          })()}
          <div className="blocos">
            {slot.intervalos.length === 0 && <small className="dica">Sem intervalos: não rende comerciais.</small>}
            {slot.intervalos.map((iv, i) => (
              <span key={i} className="bloco-intervalo">⏸ aos {iv.apos} min · {iv.anuncios.length} anúncios · {segundosTexto(segundosDe(iv.anuncios))}</span>
            ))}
          </div>
        </div>
        <div className="hora-grade__ctrl">
          {tipoDePauta(p) && ehProprio(estado, eu, p) && <button title="Pauta" onClick={() => { setMsg(null); setModal({ tipo: 'pauta', hora: h }); }}>📝</button>}
          <button title="Intervalos e anúncios" onClick={() => { setMsg(null); setModal({ tipo: 'intervalos', hora: h }); }}>⏸</button>
          <button title="Trocar programa" onClick={() => { setMsg(null); setModal({ tipo: 'programa', hora: h }); }}>⇄</button>
          <button title="Liberar esta hora" onClick={() => fazer((e) => limparHora(jogadorDe(e), dia, h))}>✕</button>
        </div>
      </div>
    );
  });

  // ---------- modais ----------
  const horaModal = modal?.hora ?? 0;
  const opcoes = modal?.tipo === 'programa' ? eu.acervo
    .map((item) => ({ item, p: estado.programas[item.programaId] }))
    .filter((x) => x.p)
    .map((x) => ({ ...x, nota: encaixe(estado, eu, x.p, x.item, horaModal), multa: violaClassificacao(eu, x.p, horaModal) }))
    .sort((a, b) => b.nota - a.nota) : [];

  function nomeAn(a: Anuncio) { return a.programa ? `Chamada: ${estado!.programas[a.programa]?.titulo || 'programa'}` : a.anunciante; }
  const contrato = (a: Anuncio) => eu.contratos.find((k) => k.anunciante === a.anunciante && k.faixa === faixaDaHora(horaModal));
  const catalogo = modal?.tipo === 'anuncio'
    ? [...[...new Set(eu.acervo.map((i) => i.programaId))].filter((id) => estado.programas[id]).map((id) => ANUNCIO[idChamada(id)]),
      ...(slotAberto?.tipo === 'anuncios' ? TELEVENDAS : []), ...SPOTS].sort((a, b) => Number(!!b.programa) - Number(!!a.programa) || Number(!!contrato(b)) - Number(!!contrato(a)) || b.valor * b.atencao - a.valor * a.atencao)
    : [];

  return (
    <div className="grade">
      <div className="dias">
        {DIAS.map((d, i) => (
          <button key={d} className={`dia ${i === dia ? 'ativo' : ''} ${i === hoje ? 'hoje' : ''}`} onClick={() => setDia(i)}>
            {d}{i === hoje && <i />}
          </button>
        ))}
      </div>

      <div className="linha-dia" title="Linha do tempo de 24 horas">
        {linha.map((x) => <i key={x.ini} style={{ left: `${(x.ini / DIA_MIN) * 100}%`, width: `${((x.fim - x.ini) / DIA_MIN) * 100}%`, background: corTrecho(x.tipo) }} />)}
        {agora >= 0 && <b style={{ left: `${(agora / DIA_MIN) * 100}%` }} />}
        {[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: `${(h / 24) * 100}%` }}>{String(h).padStart(2, '0')}h</span>)}
      </div>

      <div className="grade__resumo">
        <span>🎬 Programas <b>{duracaoTexto(minProg)}</b></span>
        <span>📺 Anúncios <b>{duracaoTexto(minAnuncio)}</b></span>
        <span>📼 Sem programação <b>{duracaoTexto(DIA_MIN - minProg - minAnuncio)}</b></span>
      </div>

      <div className="grade__acoes">
        <button className="botao botao--fantasma" onClick={() => fazer((e) => montarGradeAuto(e, jogadorDe(e), true, [dia]), 'Horários vazios preenchidos.')}>✨ Preencher vazios</button>
        <button className="botao botao--fantasma" onClick={() => { if (confirm(`Refazer toda a grade de ${DIAS_LONGO[dia]} automaticamente?`)) fazer((e) => montarGradeAuto(e, jogadorDe(e), false, [dia])); }}>🔄 Montar automático</button>
        <button className="botao botao--fantasma" onClick={() => fazer((e) => copiarDia(e, jogadorDe(e), dia), `${DIAS_LONGO[dia]} copiada para toda a semana.`)}>📋 Copiar {DIAS[dia]} p/ semana</button>
        <button className="botao botao--fantasma" onClick={() => { if (confirm(`Apagar toda a grade de ${DIAS_LONGO[dia]}?`)) fazer((e) => limparDia(jogadorDe(e), dia)); }}>🗑️ Limpar</button>
      </div>

      <p className="dica">
        Cada programa começa na hora escolhida. Os <b>intervalos</b> interrompem o programa, passam os anúncios e ele volta de onde parou, sem mudar o roteiro.
        Você escolhe o horário e o episódio; o conteúdo de programas comprados ou licenciados é responsabilidade da produtora (só jornalismo e produções do seu estúdio têm pauta sua). Programas ao vivo não têm episódios: cada exibição é uma edição nova (ex.: 2026-12).
        Séries com episódios curtos (como sitcoms e desenhos de 23 min) entram em <b>sessão dupla</b> ou tripla para completar a hora; você pode escolher o episódio e quantos passam seguidos.
        Uma <b>hora de anúncios</b> recebe blocos (cada bloco é um anúncio) até completar 60 min. Cada anúncio rende dinheiro, mas os chatos espantam o público; acima de 12 min por hora, a audiência cai.
        {eu.acervo.length < 6 && <> Seu acervo está pequeno: <Link className="link" to="/painel/mercado">compre programas no Mercado</Link>.</>}
      </p>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <div className="horas-grade">{linhas}</div>

      {modal && (
        <div className="modal" onClick={() => setModal(null)}>
          <div className="modal__caixa modal__caixa--lista modal__caixa--largo" onClick={(e) => e.stopPropagation()}>
            <div className="modal__cab">
              <h2>{DIAS[dia]} · {hhmm(horaModal * 60)} {modal.tipo === 'programa' ? '· Programa' : modal.tipo === 'intervalos' ? '· Intervalos' : modal.tipo === 'pauta' ? '· Pauta' : '· Anúncios'}</h2>
              <button className="fechar" onClick={() => setModal(null)}>✕</button>
            </div>
            {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

            {modal.tipo === 'programa' && (
              <>
                <label className="check"><input type="checkbox" checked={comIntervalos} onChange={(e) => setComIntervalos(e.target.checked)} /> Colocar intervalos com anúncios automaticamente (completa a hora)</label>
                <div className="opcoes">
                  {opcoes.length === 0 && <div className="vazio">Seu acervo está vazio. <Link className="link" to="/painel/mercado">Ir ao Mercado →</Link></div>}
                  {opcoes.map(({ item, p, nota, multa }) => {
                    const g = GENEROS[p.genero];
                    return (
                      <button key={p.id} className="opcao" onClick={() => { if (!fazer((e) => colocarPrograma(e, jogadorDe(e), dia, horaModal, p.id, comIntervalos))) setModal(null); }}>
                        <span className="faixa__emoji">{p.producaoId ? '⭐' : g.emoji}</span>
                        <span className="opcao__txt">
                          <strong>{p.titulo}</strong>
                          <small>
                            {g.nome} · {sessaoSugerida(p) > 1 ? `${sessaoSugerida(p)} eps de ${p.duracao} min (sessão ${sessaoSugerida(p) === 2 ? 'dupla' : 'tripla'})` : duracaoTexto(p.duracao)} · ocupa {Math.max(1, Math.ceil((p.duracao * sessaoSugerida(p)) / 60))}h · Q{p.qualidade} · {p.classificacao === 0 ? 'Livre' : `${p.classificacao} anos`}
                            {p.formato === 'serie' && ` · ep. ${item.episodio}/${p.episodios}`}
                            {p.formato === 'filme' && ` · ${item.restantes} exib. · frescor ${Math.round(item.frescor * 100)}%`}
                            {p.formato === 'casa' && ` · ${dinheiro(p.preco)}/exib.`}
                          </small>
                        </span>
                        {multa ? <em className="multa">⚠️ multa</em> : <Estrelas n={nota} />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {modal.tipo === 'pauta' && <Pauta dia={dia} hora={horaModal} onFechar={() => setModal(null)} />}

            {modal.tipo === 'intervalos' && slotAberto?.tipo === 'programa' && (() => {
              const s = slotAberto as Extract<Slot, { tipo: 'programa' }>;
              const p = estado.programas[s.p];
              return (
                <div className="opcoes">
                  <p className="dica">"{p?.titulo}" tem {duracaoTexto(conteudoSlot(estado, s))} de conteúdo e termina às {hhmm(horaModal * 60 + duracaoSlot(estado, s))}. Em cada intervalo o programa pausa e volta depois dos anúncios.</p>
                  {s.intervalos.map((iv, i) => (
                    <div key={i} className="intervalo-edit">
                      <div className="linha-input">
                        <strong>⏸ Intervalo {i + 1}</strong>
                        <span>aos {iv.apos} min</span>
                        <input type="range" min={1} max={Math.max(1, conteudoSlot(estado, s) - 1)} value={iv.apos} onChange={(ev) => fazer((e) => moverIntervalo(e, jogadorDe(e), dia, horaModal, i, Number(ev.target.value)))} />
                        <button className="botao botao--fantasma" onClick={() => fazer((e) => removerIntervalo(jogadorDe(e), dia, horaModal, i))}>✕</button>
                      </div>
                      <div className="blocos">
                        {iv.anuncios.map((id, k) => {
                          const a = ANUNCIO[id];
                          return a ? (
                            <span key={k} className={`bloco-anuncio spot ${a.programa ? 'chamada' : ''}`}>{a.emoji} {nomeAn(a)} <small>{segundosTexto(a.segundos)}</small>
                              <button onClick={() => fazer((e) => removerAnuncio(jogadorDe(e), dia, horaModal, k, i))}>✕</button>
                            </span>
                          ) : null;
                        })}
                        <button className="bloco-novo" onClick={() => setModal({ tipo: 'anuncio', hora: horaModal, intervalo: i })}>＋ anúncio</button>
                      </div>
                    </div>
                  ))}
                  <button className="botao botao--fantasma" onClick={() => fazer((e) => adicionarIntervalo(e, jogadorDe(e), dia, horaModal, conteudoSlot(estado, s) / 2), 'Intervalo adicionado.')}>＋ Novo intervalo</button>
                </div>
              );
            })()}

            {modal.tipo === 'anuncio' && (
              <>
                <p className="dica">
                  Toque para adicionar. {modal.intervalo !== undefined ? `Entra no intervalo ${modal.intervalo + 1}.` : 'Cada toque empilha um bloco na hora de anúncios.'}
                  {' '}<b>💰 Receita</b> depende da audiência do momento ({FAIXAS[faixaDaHora(horaModal)].nome}). <b>👀 Atenção</b>: quanto do público fica durante o anúncio.
                  {modal.intervalo !== undefined && <> <button className="link-botao" onClick={() => setModal({ tipo: 'intervalos', hora: horaModal })}>← voltar aos intervalos</button></>}
                </p>
                <div className="opcoes">
                  {catalogo.map((a) => {
                    const k = contrato(a);
                    return (
                      <button key={a.id} className="opcao" onClick={() => fazer((e) => adicionarAnuncio(e, jogadorDe(e), dia, horaModal, a.id, modal.intervalo), `${nomeAn(a)} adicionado.`)}>
                        <span className="faixa__emoji">{a.emoji}</span>
                        <span className="opcao__txt">
                          <strong>{nomeAn(a)}{k && <em className="selo-mini">contrato {k.feitos}/{k.total}</em>}{a.programa && <em className="selo-mini">sem receita · +3% de público no programa por chamada</em>}</strong>
                          <small>{a.produto} · {segundosTexto(a.segundos)}{a.tipo === 'televenda' ? ` · paga fixo ${dinheiro(Math.round(a.fixo * estado.pop / 13))}` : ''}</small>
                        </span>
                        <span className="anuncio-notas">
                          {a.tipo === 'spot' && <small>💰 <i style={{ width: `${(a.valor / 1.6) * 100}%` }} /></small>}
                          <small>👀 <i style={{ width: `${(a.atencao / 1.15) * 100}%` }} /></small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
