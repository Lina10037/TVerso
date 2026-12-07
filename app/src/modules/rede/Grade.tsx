import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { DIAS, DIAS_LONGO, GENEROS, SLOTS, dinheiro, horaTexto } from '../../jogo/dados';
import { colocar, copiarDia, diaSemana, encaixe, jogadorDe, limparDia, montarGradeAuto, remover, violaClassificacao } from '../../jogo/motor';
import Fundar from './Fundar';

function Estrelas({ n }: { n: number }) {
  const cheias = Math.round(n);
  return <span className="estrelas">{'★'.repeat(cheias)}<span>{'★'.repeat(5 - cheias)}</span></span>;
}

export default function Grade() {
  const { estado, agir } = useJogo();
  const [dia, setDia] = useState(() => (estado ? diaSemana(estado) : 0));
  const [escolhendo, setEscolhendo] = useState<number | null>(null);
  if (!estado) return <Fundar />;

  const eu = jogadorDe(estado);
  const hoje = diaSemana(estado);
  const linha = eu.grade[dia];

  const escolher = (programaId: string) => {
    if (escolhendo === null) return;
    agir((e) => colocar(e, jogadorDe(e), dia, escolhendo, programaId));
    setEscolhendo(null);
  };

  const hEscolhida = escolhendo !== null ? SLOTS[escolhendo] : 0;
  const opcoes = escolhendo === null ? [] : eu.acervo
    .map((item) => ({ item, p: estado.programas[item.programaId] }))
    .filter((x) => x.p)
    .map((x) => ({ ...x, nota: encaixe(estado, eu, x.p, x.item, hEscolhida), multa: violaClassificacao(eu, x.p, hEscolhida) }))
    .sort((a, b) => b.nota - a.nota);

  return (
    <div className="grade">
      <div className="dias">
        {DIAS.map((d, i) => (
          <button key={d} className={`dia ${i === dia ? 'ativo' : ''} ${i === hoje ? 'hoje' : ''}`} onClick={() => setDia(i)}>
            {d}{i === hoje && <i />}
          </button>
        ))}
      </div>

      <div className="grade__acoes">
        <button className="botao botao--fantasma" onClick={() => agir((e) => montarGradeAuto(e, jogadorDe(e), true, [dia]))}>✨ Preencher vazios</button>
        <button className="botao botao--fantasma" onClick={() => agir((e) => copiarDia(jogadorDe(e), dia))}>📋 Copiar {DIAS[dia]} p/ semana</button>
        <button className="botao botao--fantasma" onClick={() => agir((e) => limparDia(jogadorDe(e), dia))}>🗑️ Limpar {DIAS[dia]}</button>
      </div>

      <p className="dica">
        {DIAS_LONGO[dia]} — toque num horário para escolher o programa. As estrelas mostram o quanto ele combina com o horário e o público.
        {eu.acervo.length < 6 && <> Seu acervo está pequeno: <Link className="link" to="/painel/mercado">compre programas no Mercado</Link>.</>}
      </p>

      <div className="faixas">
        {SLOTS.map((h, s) => {
          const cel = linha[s];
          const p = cel ? estado.programas[cel.p] : null;
          const item = cel ? eu.acervo.find((i) => i.programaId === cel.p) : null;
          const g = p ? GENEROS[p.genero] : null;
          const agora = dia === hoje && h === estado.hora;
          if (cel && cel.parte > 0) {
            return (
              <div key={h} className={`faixa faixa--cont ${agora ? 'agora' : ''}`}>
                <span className="faixa__hora">{horaTexto(h)}</span>
                <span className="faixa__cont">↳ continuação</span>
              </div>
            );
          }
          return (
            <button key={h} className={`faixa ${!p ? 'faixa--vazia' : ''} ${agora ? 'agora' : ''} ${h >= 18 && h <= 22 ? 'faixa--nobre' : ''}`} onClick={() => setEscolhendo(s)}>
              <span className="faixa__hora">{horaTexto(h)}{h >= 18 && h <= 22 && <i>nobre</i>}</span>
              {p && g && item ? (
                <span className="faixa__prog">
                  <span className="faixa__emoji">{g.emoji}</span>
                  <span>
                    <strong>{p.titulo}</strong>
                    <small>
                      {g.nome} · {p.duracao}h · Q{p.qualidade}
                      {p.formato === 'serie' && ` · ep. ${item.episodio}/${p.episodios}`}
                      {p.formato === 'filme' && ` · ${item.restantes} exib.`}
                    </small>
                  </span>
                  {violaClassificacao(eu, p, h) ? <em className="multa">⚠️ multa</em> : <Estrelas n={encaixe(estado, eu, p, item, h)} />}
                </span>
              ) : (
                <span className="faixa__vazio">+ Escolher programa</span>
              )}
            </button>
          );
        })}
      </div>

      {escolhendo !== null && (
        <div className="modal" onClick={() => setEscolhendo(null)}>
          <div className="modal__caixa modal__caixa--lista" onClick={(e) => e.stopPropagation()}>
            <div className="modal__cab">
              <h2>{DIAS[dia]} · {horaTexto(hEscolhida)}</h2>
              <button className="fechar" onClick={() => setEscolhendo(null)}>✕</button>
            </div>
            {linha[escolhendo] && (
              <button className="botao botao--fantasma" onClick={() => { agir((e) => remover(e, jogadorDe(e), dia, escolhendo)); setEscolhendo(null); }}>
                🗑️ Deixar este horário vazio
              </button>
            )}
            <div className="opcoes">
              {opcoes.length === 0 && <div className="vazio">Seu acervo está vazio. <Link className="link" to="/painel/mercado">Ir ao Mercado →</Link></div>}
              {opcoes.map(({ item, p, nota, multa }) => {
                const g = GENEROS[p.genero];
                return (
                  <button key={p.id} className="opcao" onClick={() => escolher(p.id)}>
                    <span className="faixa__emoji">{g.emoji}</span>
                    <span className="opcao__txt">
                      <strong>{p.titulo}</strong>
                      <small>
                        {g.nome} · {p.duracao}h · Qualidade {p.qualidade} · {p.classificacao === 0 ? 'Livre' : `${p.classificacao} anos`}
                        {p.formato === 'serie' && ` · ep. ${item.episodio}/${p.episodios}`}
                        {p.formato === 'filme' && ` · ${item.restantes} exibições · frescor ${Math.round(item.frescor * 100)}%`}
                        {p.formato === 'casa' && ` · ${dinheiro(p.preco)} por exibição`}
                      </small>
                    </span>
                    {multa ? <em className="multa">⚠️ multa</em> : <Estrelas n={nota} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
