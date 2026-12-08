import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { DIAS, DIAS_LONGO, GENEROS, dinheiro } from '../../jogo/dados';
import {
  DIA_MIN, ajustarDuracao, copiarDia, diaSemana, encaixe, inicios, inserirIntervalo, inserirLocal, inserirPrograma,
  jogadorDe, limparDia, montarGradeAuto, moverItem, removerItem, totalDia, violaClassificacao,
} from '../../jogo/motor';
import { duracaoTexto, hhmm } from '../../jogo/tempo';
import type { ItemGrade } from '../../jogo/tipos';
import Fundar from './Fundar';

function Estrelas({ n }: { n: number }) {
  const cheias = Math.round(n);
  return <span className="estrelas">{'★'.repeat(cheias)}<span>{'★'.repeat(5 - cheias)}</span></span>;
}

/** Editor da grade: linha do tempo do dia, em minutos. Cada item começa quando o anterior termina. */
export default function Grade() {
  const { estado, agir } = useJogo();
  const [dia, setDia] = useState(() => (estado ? diaSemana(estado) : 0));
  const [inserir, setInserir] = useState<number | null>(null);
  const [aba, setAba] = useState<'prog' | 'intervalo' | 'local'>('prog');
  if (!estado) return <Fundar />;

  const eu = jogadorDe(estado);
  const hoje = diaSemana(estado);
  const itens = eu.grade[dia];
  const ini = inicios(itens);
  const total = totalDia(itens);
  const minProg = itens.reduce((t, it) => t + (it.tipo === 'prog' ? it.dur : 0), 0);
  const minCom = itens.reduce((t, it) => t + (it.tipo === 'intervalo' ? it.dur : 0), 0);
  const agora = dia === hoje ? estado.minuto : -1;
  const fazer = (acao: Parameters<typeof agir>[0]) => agir(acao);

  const inicioInsercao = inserir === null ? 0 : inserir < itens.length ? ini[inserir] : total;
  const horaInsercao = Math.floor(Math.min(inicioInsercao, DIA_MIN - 1) / 60);
  const opcoes = inserir === null ? [] : eu.acervo
    .map((item) => ({ item, p: estado.programas[item.programaId] }))
    .filter((x) => x.p)
    .map((x) => ({ ...x, nota: encaixe(estado, eu, x.p, x.item, horaInsercao), multa: violaClassificacao(eu, x.p, horaInsercao) }))
    .sort((a, b) => b.nota - a.nota);

  const adicionar = (fn: (pos: number) => void) => {
    if (inserir === null) return;
    fn(inserir);
    setInserir(null);
  };

  const cor = (it: ItemGrade) => {
    if (it.tipo === 'intervalo') return '#f5c451';
    if (it.tipo === 'local') return '#3a4560';
    return '#2f7bff';
  };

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
        {itens.map((it, i) => (
          <i key={it.id} style={{ left: `${(ini[i] / DIA_MIN) * 100}%`, width: `${(Math.min(it.dur, Math.max(0, DIA_MIN - ini[i])) / DIA_MIN) * 100}%`, background: cor(it) }} />
        ))}
        {agora >= 0 && <b style={{ left: `${(agora / DIA_MIN) * 100}%` }} />}
        {[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: `${(h / 24) * 100}%` }}>{String(h).padStart(2, '0')}h</span>)}
      </div>

      <div className="grade__resumo">
        <span>🎬 Programas <b>{duracaoTexto(minProg)}</b></span>
        <span>📺 Comerciais <b>{minCom} min</b></span>
        <span>{total < DIA_MIN ? <>⏳ Sem programação <b>{duracaoTexto(DIA_MIN - total)}</b></> : total > DIA_MIN ? <em className="multa">⚠️ Passa de 24h em {duracaoTexto(total - DIA_MIN)}</em> : <>✅ Dia completo</>}</span>
      </div>

      <div className="grade__acoes">
        <button className="botao botao--fantasma" onClick={() => fazer((e) => montarGradeAuto(e, jogadorDe(e), true, [dia]))}>✨ Completar até 24h</button>
        <button className="botao botao--fantasma" onClick={() => { if (confirm(`Refazer toda a grade de ${DIAS_LONGO[dia]} automaticamente?`)) fazer((e) => montarGradeAuto(e, jogadorDe(e), false, [dia])); }}>🔄 Montar automático</button>
        <button className="botao botao--fantasma" onClick={() => fazer((e) => copiarDia(e, jogadorDe(e), dia))}>📋 Copiar {DIAS[dia]} p/ semana</button>
        <button className="botao botao--fantasma" onClick={() => { if (confirm(`Apagar toda a grade de ${DIAS_LONGO[dia]}?`)) fazer((e) => limparDia(jogadorDe(e), dia)); }}>🗑️ Limpar</button>
      </div>

      <p className="dica">
        {DIAS_LONGO[dia]}: a programação roda exatamente nesta ordem a partir das 00:00. Cada programa tem a sua duração real, e os intervalos
        comerciais também ocupam tempo: ao mudar um item, tudo o que vem depois é empurrado. Os comerciais dão a receita, mas mais de 12 min por hora irrita o público.
        {eu.acervo.length < 6 && <> Seu acervo está pequeno: <Link className="link" to="/painel/mercado">compre programas no Mercado</Link>.</>}
      </p>

      <div className="linha-tempo">
        {itens.length === 0 && <div className="vazio">Dia vazio. Use <b>✨ Completar até 24h</b> ou adicione itens.</div>}
        {itens.map((it, i) => {
          const p = it.p ? estado.programas[it.p] : null;
          const item = it.p ? eu.acervo.find((x) => x.programaId === it.p) : null;
          const g = p ? GENEROS[p.genero] : null;
          const fim = ini[i] + it.dur;
          const noArAgora = agora >= ini[i] && agora < fim;
          const fora = ini[i] >= DIA_MIN;
          const h = Math.floor(ini[i] / 60);
          return (
            <div key={it.id} className={`bloco-grade bloco-grade--${it.tipo} ${noArAgora ? 'agora' : ''} ${fora ? 'fora' : ''}`} style={it.tipo === 'prog' ? { minHeight: Math.min(120, 44 + it.dur / 2) } : undefined}>
              <div className="bloco-grade__hora">
                <b>{hhmm(ini[i])}</b>
                <small>até {hhmm(fim)}</small>
              </div>
              <div className="bloco-grade__corpo">
                {it.tipo === 'prog' && p && g && item ? (
                  <>
                    <span className="faixa__emoji">{g.emoji}</span>
                    <span className="bloco-grade__txt">
                      <strong>{p.titulo}{noArAgora && <em className="no-ar">● NO AR</em>}</strong>
                      <small>
                        {g.nome} · {duracaoTexto(p.duracao)} · Q{p.qualidade}
                        {p.formato === 'serie' && ` · ep. ${item.episodio}/${p.episodios}`}
                        {p.formato === 'filme' && ` · ${item.restantes} exib.`}
                        {p.formato === 'casa' && ` · ${dinheiro(p.preco)}/exib.`}
                      </small>
                    </span>
                    {violaClassificacao(eu, p, h) ? <em className="multa">⚠️ multa</em> : <Estrelas n={encaixe(estado, eu, p, item, h)} />}
                  </>
                ) : it.tipo === 'intervalo' ? (
                  <>
                    <span className="faixa__emoji">📺</span>
                    <span className="bloco-grade__txt"><strong>Intervalo comercial{noArAgora && <em className="no-ar">● NO AR</em>}</strong><small>Receita de anúncios e patrocínios</small></span>
                    <span className="ajuste">
                      <button onClick={() => fazer((e) => ajustarDuracao(jogadorDe(e), dia, i, it.dur - 1))}>−</button>
                      <b>{it.dur} min</b>
                      <button onClick={() => fazer((e) => ajustarDuracao(jogadorDe(e), dia, i, it.dur + 1))}>+</button>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="faixa__emoji">📼</span>
                    <span className="bloco-grade__txt"><strong>Programação local{noArAgora && <em className="no-ar">● NO AR</em>}</strong><small>Preenchimento: grátis, mas quase sem audiência</small></span>
                    <span className="ajuste">
                      <button onClick={() => fazer((e) => ajustarDuracao(jogadorDe(e), dia, i, it.dur - 15))}>−</button>
                      <b>{duracaoTexto(it.dur)}</b>
                      <button onClick={() => fazer((e) => ajustarDuracao(jogadorDe(e), dia, i, it.dur + 15))}>+</button>
                    </span>
                  </>
                )}
              </div>
              <div className="bloco-grade__ctrl">
                <button title="Subir" disabled={i === 0} onClick={() => fazer((e) => moverItem(jogadorDe(e), dia, i, -1))}>↑</button>
                <button title="Descer" disabled={i === itens.length - 1} onClick={() => fazer((e) => moverItem(jogadorDe(e), dia, i, 1))}>↓</button>
                <button title="Inserir depois" onClick={() => { setInserir(i + 1); setAba('prog'); }}>＋</button>
                <button title="Remover" onClick={() => fazer((e) => removerItem(jogadorDe(e), dia, i))}>✕</button>
              </div>
            </div>
          );
        })}
        <button className="botao botao--principal" onClick={() => { setInserir(itens.length); setAba('prog'); }}>＋ Adicionar às {hhmm(Math.min(total, DIA_MIN))}</button>
      </div>

      {inserir !== null && (
        <div className="modal" onClick={() => setInserir(null)}>
          <div className="modal__caixa modal__caixa--lista" onClick={(e) => e.stopPropagation()}>
            <div className="modal__cab">
              <h2>{DIAS[dia]} · começa {hhmm(inicioInsercao)}</h2>
              <button className="fechar" onClick={() => setInserir(null)}>✕</button>
            </div>
            <div className="abas">
              <button className={`aba ${aba === 'prog' ? 'ativo' : ''}`} onClick={() => setAba('prog')}>🎬 Programa</button>
              <button className={`aba ${aba === 'intervalo' ? 'ativo' : ''}`} onClick={() => setAba('intervalo')}>📺 Intervalo</button>
              <button className={`aba ${aba === 'local' ? 'ativo' : ''}`} onClick={() => setAba('local')}>📼 Local</button>
            </div>
            {aba === 'prog' && (
              <div className="opcoes">
                {opcoes.length === 0 && <div className="vazio">Seu acervo está vazio. <Link className="link" to="/painel/mercado">Ir ao Mercado →</Link></div>}
                {opcoes.map(({ item, p, nota, multa }) => {
                  const g = GENEROS[p.genero];
                  return (
                    <button key={p.id} className="opcao" onClick={() => adicionar((pos) => fazer((e) => inserirPrograma(e, jogadorDe(e), dia, pos, p.id)))}>
                      <span className="faixa__emoji">{g.emoji}</span>
                      <span className="opcao__txt">
                        <strong>{p.titulo}</strong>
                        <small>
                          {g.nome} · {duracaoTexto(p.duracao)} (até {hhmm(inicioInsercao + p.duracao)}) · Q{p.qualidade} · {p.classificacao === 0 ? 'Livre' : `${p.classificacao} anos`}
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
            )}
            {aba === 'intervalo' && (
              <div className="opcoes-tempo">
                <p className="dica">Intervalo comercial: gera receita pela audiência do momento e cumpre contratos de patrocínio. O público cai um pouco durante os comerciais.</p>
                {[2, 3, 4, 5, 8].map((m) => (
                  <button key={m} className="tipo" onClick={() => adicionar((pos) => fazer((e) => inserirIntervalo(e, jogadorDe(e), dia, pos, m)))}>
                    <strong>{m} min</strong><small>até {hhmm(inicioInsercao + m)}</small>
                  </button>
                ))}
              </div>
            )}
            {aba === 'local' && (
              <div className="opcoes-tempo">
                <p className="dica">Programação local (vinheta, clipes, chamada): não custa nada, mas quase ninguém assiste. Boa para a madrugada.</p>
                {[15, 30, 60, 120, 240].map((m) => (
                  <button key={m} className="tipo" onClick={() => adicionar((pos) => fazer((e) => inserirLocal(e, jogadorDe(e), dia, pos, m)))}>
                    <strong>{duracaoTexto(m)}</strong><small>até {hhmm(inicioInsercao + m)}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
