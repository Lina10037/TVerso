import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { jogadorDe } from '../../jogo/motor';
import { QUADROS, avaliarPauta, capacidade, definirPauta, diaDaGrade, ehDesenho, noticiasParaPauta, tipoDePauta } from '../../jogo/pauta';
import { buscarTalentos } from '../../jogo/talentos';
import { dataTexto } from '../../jogo/tempo';
import type { Slot } from '../../jogo/tipos';
import FotoNoticia from '../../components/FotoNoticia';
import { roteiroDaMateria } from '../../jogo/roteiro';

type SlotPrograma = Extract<Slot, { tipo: 'programa' }>;

/** Editor da pauta de um horário: notícias do jornal, quadros e convidado, ou desenhos do bloco infantil. */
export default function Pauta({ dia, hora, onFechar }: { dia: number; hora: number; onFechar: () => void }) {
  const { estado, agir } = useJogo();
  const eu = estado ? jogadorDe(estado) : null;
  const slot = eu?.grade[dia][hora] as SlotPrograma | null;
  const p = slot && estado ? estado.programas[slot.p] : null;
  const tipo = p ? tipoDePauta(p) : null;
  const diaAbs = estado ? diaDaGrade(estado, dia) : 0;
  const [sel, setSel] = useState<string[]>(() => {
    if (!slot?.pauta) return [];
    if (tipo === 'jornal' && slot.pauta.dia !== diaAbs) return [];
    return slot.pauta.itens;
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [verMaisConvidados, setVerMaisConvidados] = useState(false);
  if (!estado || !eu || !slot || !p || !tipo) return <div className="vazio">Esse programa não tem pauta.</div>;

  const cap = capacidade(p, slot.eps || 1);
  const itens = sel.filter((x) => !x.startsWith('t:'));
  const convidado = sel.find((x) => x.startsWith('t:'));
  const previa = avaliarPauta(estado, eu, { ...slot, pauta: { dia: tipo === 'jornal' ? diaAbs : undefined, itens: sel } }, p, hora, diaAbs);
  const auto = avaliarPauta(estado, eu, { ...slot, pauta: undefined }, p, hora, diaAbs);
  const alternar = (id: string) => {
    setMsg(null);
    if (sel.includes(id)) return setSel(sel.filter((x) => x !== id));
    if (id.startsWith('t:')) return setSel([...sel.filter((x) => !x.startsWith('t:')), id]);
    if (itens.length >= cap) return setMsg(`Cabem no máximo ${cap} itens nesse programa.`);
    setSel([...sel, id]);
  };
  const salvar = () => {
    const erro = agir((e) => definirPauta(e, jogadorDe(e), dia, hora, sel.length ? sel : null));
    if (erro) setMsg(erro); else onFechar();
  };
  const efeito = (f: number) => `${f >= 1 ? '+' : ''}${Math.round((f - 1) * 100)}%`;

  return (
    <div className="pauta">
      <p className="dica">
        {tipo === 'jornal' && <>📰 <b>Pauta de {dataTexto(diaAbs)}</b>. Escolha até {cap} notícias para "{p.titulo}". Pense em quem está vendo nessa hora: de manhã, idosos e crianças; à noite, adultos. A notícia urgente e variedade de editorias ajudam. Sem pauta, a redação monta uma automática.</>}
        {tipo === 'quadros' && <>🎬 Escolha até {cap} quadros para "{p.titulo}" e, se quiser, um convidado famoso (paga o cachê a cada exibição, mas atrai público pela fama).</>}
        {tipo === 'bloco' && <>🎈 "{p.titulo}" é um programa de bloco: o apresentador chama os desenhos do seu acervo (séries infantis, animes e filmes de animação). Cabem até {cap}. Cada desenho exibido conta um episódio e paga o royalty, se for licenciado assim.</>}
      </p>
      <div className="pauta__placar">
        <span>Com esta pauta: <b className={previa.fator >= 1 ? 'pos' : 'neg'}>{efeito(previa.fator)}</b> de audiência</span>
        <span>Automática: <b>{efeito(auto.fator)}</b></span>
        <span>{itens.length}/{cap} itens{convidado ? ' + convidado' : ''}</span>
      </div>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <div className="opcoes">
        {tipo === 'jornal' && noticiasParaPauta(estado, eu, diaAbs).map((m) => (
          <button key={m.id} className={`opcao materia ${sel.includes(m.id) ? 'ativo' : ''} ${m.urgente ? 'urgente' : ''}`} onClick={() => alternar(m.id)}>
            <FotoNoticia emoji={sel.includes(m.id) ? `${itens.indexOf(m.id) + 1}` : m.emoji} editoria={m.editoria} foto={m.foto} pequena />
            <span className="opcao__txt">
              <strong>{m.manchete}</strong>
              <small className="pauta__roteiro">📝 {roteiroDaMateria(m)[2]?.texto}</small>
              <small>{m.emoji} {m.editoria} · importância {'●'.repeat(m.peso)}{'○'.repeat(5 - m.peso)} · interesse: 🧒{m.interesse[0]} 🧑{m.interesse[1]} 👨{m.interesse[2]} 👴{m.interesse[3]}</small>
            </span>
          </button>
        ))}

        {tipo === 'quadros' && (QUADROS[p.genero] || []).map((q) => (
          <button key={q.id} className={`opcao ${sel.includes(`q:${q.id}`) ? 'ativo' : ''}`} onClick={() => alternar(`q:${q.id}`)}>
            <span className="faixa__emoji">{q.emoji}</span>
            <span className="opcao__txt">
              <strong>{q.nome}</strong>
              <small>agrada: 🧒{q.interesse[0]} 🧑{q.interesse[1]} 👨{q.interesse[2]} 👴{q.interesse[3]}</small>
            </span>
            {sel.includes(`q:${q.id}`) && <em className="selo-mini">no programa</em>}
          </button>
        ))}

        {tipo === 'bloco' && (() => {
          const lista = eu.acervo.filter((i) => ehDesenho(estado.programas[i.programaId]) && i.restantes !== 0);
          if (!lista.length) return <div className="vazio">Nenhum desenho no acervo. Compre séries infantis, animes ou filmes de animação no Mercado (dá para licenciar com royalty).</div>;
          return lista.map((i) => {
            const d = estado.programas[i.programaId];
            return (
              <button key={d.id} className={`opcao ${sel.includes(d.id) ? 'ativo' : ''}`} onClick={() => alternar(d.id)}>
                <span className="faixa__emoji">{sel.includes(d.id) ? `${itens.indexOf(d.id) + 1}` : GENEROS[d.genero].emoji}</span>
                <span className="opcao__txt">
                  <strong>{d.titulo}</strong>
                  <small>{GENEROS[d.genero].nome} · Q{d.qualidade} · {d.formato === 'serie' ? `ep. ${i.episodio}/${d.episodios}` : `${i.restantes} exib.`}{i.royalty ? ` · royalty ${dinheiro(i.royalty)}/exib.` : ''}</small>
                </span>
              </button>
            );
          });
        })()}
      </div>

      {tipo === 'quadros' && (
        <div className="bloco">
          <h3 className="secao-titulo">⭐ Convidado</h3>
          <div className="opcoes">
            <button className={`opcao ${!convidado ? 'ativo' : ''}`} onClick={() => setSel(sel.filter((x) => !x.startsWith('t:')))}>
              <span className="faixa__emoji">🚫</span><span className="opcao__txt"><strong>Sem convidado</strong></span>
            </button>
            {[...buscarTalentos('ator', { ordem: 'fama' }, verMaisConvidados ? 24 : 6).itens, ...buscarTalentos('apresentador', { ordem: 'fama' }, verMaisConvidados ? 8 : 2).itens].map((t) => (
              <button key={t.id} className={`opcao ${convidado === `t:${t.id}` ? 'ativo' : ''}`} onClick={() => alternar(`t:${t.id}`)}>
                <span className="faixa__emoji">⭐</span>
                <span className="opcao__txt"><strong>{t.nome}</strong><small>fama {t.fama} · cachê {dinheiro(t.cache)} por programa</small></span>
              </button>
            ))}
          </div>
          {!verMaisConvidados && <button className="link-botao" onClick={() => setVerMaisConvidados(true)}>Ver mais famosos</button>}
        </div>
      )}

      <div className="botoes-linha">
        <button className="botao botao--principal" onClick={salvar}>Salvar pauta</button>
        <button className="botao botao--fantasma" onClick={() => { agir((e) => definirPauta(e, jogadorDe(e), dia, hora, null)); onFechar(); }}>{tipo === 'bloco' ? 'Tirar todos os desenhos' : 'Voltar ao automático'}</button>
      </div>
    </div>
  );
}
