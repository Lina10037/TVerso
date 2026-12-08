import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { TONS, dinheiro } from '../../jogo/dados';
import { escolherApresentador, escolherTom, jogadorDe } from '../../jogo/motor';
import { respostaTalento } from '../../jogo/producao';
import { buscarTalentos, porId } from '../../jogo/talentos';
import type { TomConteudo } from '../../jogo/tipos';

/** Programa da casa: a emissora escolhe quem apresenta e o tipo de conteúdo. */
export default function ApresentadorTom({ programaId }: { programaId: string }) {
  const { estado, agir } = useJogo();
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return null;
  const eu = jogadorDe(estado);
  const item = eu.acervo.find((i) => i.programaId === programaId);
  if (!item) return null;
  const ap = item.apresentador ? porId(item.apresentador) : null;
  const fixos = (eu.contratados || []).map((k) => porId(k.talento)).filter((t) => t && t.categoria === 'apresentador');
  const lista = [...fixos, ...buscarTalentos('apresentador', { ordem: 'fama' }, 14).itens.filter((t) => !fixos.some((f) => f!.id === t.id))];

  const escolher = (id: string | null) => {
    if (!id) { agir((e) => escolherApresentador(e, programaId, null)); setMsg('Apresentador da casa.'); return; }
    const t = porId(id)!;
    const fixo = eu.contratados?.some((k) => k.talento === id);
    const r = fixo ? { aceita: true, motivo: `${t.nome} é do seu elenco fixo: sem cachê extra.` } : respostaTalento(t, eu.prestigio);
    let cache = t.cache;
    if (r.contra) {
      if (!confirm(`${r.motivo}\n\nAceitar?`)) return;
      cache = r.contra;
    } else if (!r.aceita) { setMsg(r.motivo); return; }
    agir((e) => escolherApresentador(e, programaId, id, fixo ? 0 : cache));
    setMsg(r.contra ? `${t.nome} fechou por ${dinheiro(cache)} por programa.` : r.motivo);
    setAberto(false);
  };

  return (
    <div className="ap-tom">
      <div className="ap-tom__linha">
        <button className="link-botao" onClick={() => setAberto(!aberto)}>🎙️ {ap ? `${ap.nome} (fama ${ap.fama})` : 'Apresentador da casa'} ▾</button>
        <select value={item.tom || ''} onChange={(e) => agir((x) => escolherTom(x, programaId, (e.target.value || null) as TomConteudo | null))}>
          <option value="">Conteúdo padrão</option>
          {(Object.keys(TONS) as TomConteudo[]).map((k) => <option key={k} value={k}>{TONS[k].emoji} {TONS[k].nome}</option>)}
        </select>
      </div>
      {item.tom && <small className="dica">{TONS[item.tom].desc}</small>}
      {msg && <small className="dica">{msg}</small>}
      {aberto && (
        <div className="ap-tom__lista">
          <button className="opcao" onClick={() => escolher(null)}><span className="opcao__txt"><strong>Apresentador da casa</strong><small>sem cachê extra, sem bônus</small></span></button>
          {lista.map((t) => t && (
            <button key={t.id} className={`opcao ${item.apresentador === t.id ? 'ativo' : ''}`} onClick={() => escolher(t.id)}>
              <span className="opcao__txt"><strong>{t.nome}{eu.contratados?.some((k) => k.talento === t.id) && ' ⭐ elenco fixo'}</strong><small>fama {t.fama} · talento {t.talento} · {dinheiro(t.cache)}/programa</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
