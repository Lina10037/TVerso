import { useEffect, useState, type ReactNode } from 'react';
import { porId } from '../../jogo/talentos';
import type { Producao } from '../../jogo/producao';
import { TONS_ROTEIRO, escreverRoteiro, lerCritico, planejarTemporada, tomDoGenero, type Briefing, type Ritmo, type Tom } from '../../jogo/roteirista';

const palavras = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Fase 5 · Sala de roteiristas: briefing, escrita (com o roteirista "digitando"), leitura crítica e plano da temporada. */
export default function SalaRoteiristas({ p, editavel, mudar, cartaoRoteirista }: { p: Producao; editavel: boolean; mudar: (x: Partial<Producao>) => void; cartaoRoteirista: ReactNode }) {
  const r = p.roteiristaId ? porId(p.roteiristaId) : null;
  const b: Briefing = p.briefing || { tom: tomDoGenero(p.genero), ritmo: 'medio', cenas: 6, gancho: true, foco: [], pedido: '' };
  const [digitando, setDigitando] = useState<{ texto: string; i: number; ep: number } | null>(null);
  const [revisao, setRevisao] = useState(0);
  const [epAberto, setEpAberto] = useState(1);
  const leitura = lerCritico(epAberto === 1 ? p.roteiro : p.roteiros?.[epAberto] || '', p.genero);
  const mudarB = (x: Partial<Briefing>) => mudar({ briefing: { ...b, ...x } });

  // o roteirista "digita" o texto na tela
  useEffect(() => {
    if (!digitando) return;
    if (digitando.i >= digitando.texto.length) {
      if (digitando.ep === 1) mudar({ roteiro: digitando.texto, roteiroAuto: true });
      else mudar({ roteiros: { ...(p.roteiros || {}), [digitando.ep]: digitando.texto } });
      setDigitando(null);
      return;
    }
    const t = window.setTimeout(() => setDigitando({ ...digitando, i: digitando.i + 28 }), 40);
    return () => window.clearTimeout(t);
  }, [digitando]); // eslint-disable-line react-hooks/exhaustive-deps

  const escrever = (ep: number) => {
    if (!r) return;
    const plano = p.temporada?.find((x) => x.n === ep);
    const texto = escreverRoteiro(p, r, { ...b, pedido: `${b.pedido}${revisao ? ` #${revisao}` : ''}` }, ep, plano?.titulo);
    setRevisao(revisao + 1);
    setEpAberto(ep);
    setDigitando({ texto, i: 0, ep });
  };
  const textoAtual = digitando && digitando.ep === epAberto ? digitando.texto.slice(0, digitando.i) : epAberto === 1 ? p.roteiro : p.roteiros?.[epAberto] || '';
  const nomes = p.personagens.filter((c) => c.nome.trim()).map((c) => c.nome.trim());

  return (
    <div className="sala">
      <p className="dica">O roteiro é o coração do TVerso: críticos e público avaliam o texto, não um vídeo. Escreva você mesmo ou contrate um roteirista, passe o briefing e ele escreve. A leitura crítica avalia qualquer roteiro e vale até 35 pontos na nota.</p>
      <div className="roteirista">
        <strong>✍️ Roteirista</strong>
        {cartaoRoteirista}
      </div>

      {r && editavel && (
        <div className="sala__briefing">
          <b>📋 Briefing para {r.nome}</b>
          <div className="botoes-linha">
            {(Object.keys(TONS_ROTEIRO) as Tom[]).map((t) => <button key={t} className={`chip-filtro ${b.tom === t ? 'ativo' : ''}`} onClick={() => mudarB({ tom: t })}>{TONS_ROTEIRO[t].emoji} {TONS_ROTEIRO[t].nome}</button>)}
          </div>
          <div className="botoes-linha">
            {(['lento', 'medio', 'rapido'] as Ritmo[]).map((x) => <button key={x} className={`chip-filtro ${b.ritmo === x ? 'ativo' : ''}`} onClick={() => mudarB({ ritmo: x })}>{x === 'lento' ? '🐢 Lento' : x === 'medio' ? '🚶 Médio' : '🏃 Rápido'}</button>)}
            <label className="sala__check"><input type="checkbox" checked={b.gancho} onChange={(e) => mudarB({ gancho: e.target.checked })} /> Terminar com gancho</label>
          </div>
          <label className="campo"><span>Cenas: {b.cenas}</span><input type="range" min={3} max={14} value={b.cenas} onChange={(e) => mudarB({ cenas: Number(e.target.value) })} /></label>
          {nomes.length > 0 && (
            <div className="botoes-linha">
              <small>Foco em:</small>
              {nomes.map((n) => <button key={n} className={`chip-filtro ${b.foco.includes(n) ? 'ativo' : ''}`} onClick={() => mudarB({ foco: b.foco.includes(n) ? b.foco.filter((x) => x !== n) : [...b.foco, n] })}>{n}</button>)}
            </div>
          )}
          <label className="campo"><span>Pedido livre (palavras-chave, separadas por vírgula)</span><input value={b.pedido} maxLength={120} placeholder="ex.: herança, casamento, segredo do avô" onChange={(e) => mudarB({ pedido: e.target.value })} /></label>
          <div className="botoes-linha">
            <button className="botao botao--principal" disabled={!!digitando} onClick={() => escrever(1)}>{p.roteiro.trim() ? '🔁 Reescrever o piloto' : '✍️ Escrever o piloto'}</button>
            {p.episodios > 1 && <button className="botao botao--fantasma" onClick={() => mudar({ temporada: planejarTemporada(p, r, b) })}>🗂️ Planejar a temporada</button>}
          </div>
        </div>
      )}

      {p.temporada && p.temporada.length > 1 && (
        <div className="sala__temporada">
          <b>🗂️ Temporada · {p.temporada.length} episódios</b>
          <div className="sala__eps">
            {p.temporada.map((x) => (
              <button key={x.n} className={`sala__ep ${epAberto === x.n ? 'ativo' : ''} ${(x.n === 1 ? p.roteiro.trim() : p.roteiros?.[x.n]) ? 'escrito' : ''}`} onClick={() => setEpAberto(x.n)}>
                <b>Ep. {x.n} · {x.titulo}</b><small>{x.resumo}</small>
              </button>
            ))}
          </div>
          {r && editavel && epAberto > 1 && <button className="botao botao--principal" disabled={!!digitando} onClick={() => escrever(epAberto)}>✍️ Escrever o episódio {epAberto}</button>}
        </div>
      )}

      <label className="campo">
        <span>{epAberto === 1 ? 'Roteiro do episódio piloto' : `Roteiro do episódio ${epAberto}`} · {palavras(textoAtual)} palavras{digitando ? ` · ${r?.nome} está escrevendo…` : p.roteiroAuto && epAberto === 1 ? ' · escrito pelo roteirista' : ''}</span>
        <textarea className={`roteiro ${digitando ? 'roteiro--digitando' : ''}`} rows={18} value={textoAtual} disabled={!editavel || !!digitando}
          onChange={(e) => (epAberto === 1 ? mudar({ roteiro: e.target.value, roteiroAuto: false }) : mudar({ roteiros: { ...(p.roteiros || {}), [epAberto]: e.target.value } }))}
          placeholder={'CENA 1 — INT. DELEGACIA — NOITE\nLARA entra encharcada de chuva...\nLARA: Eu sei quem foi.\n'} />
      </label>

      <div className="sala__leitura">
        <b>🧐 Leitura crítica · {leitura.nota}/{leitura.max}</b>
        {leitura.itens.map((x) => (
          <div key={x.nome} className="sala__item">
            <span>{x.nome}</span>
            <span className="progresso"><i style={{ width: `${(x.pontos / x.max) * 100}%` }} /></span>
            <b>{x.pontos}/{x.max}</b>
            <small>{x.comentario}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
