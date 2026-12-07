import { useEffect, useState } from 'react';
import type { Estado } from '../jogo/tipos';
import { GENEROS, SLOTS, horaTexto } from '../jogo/dados';
import { celulaEm, diaSemana, noAr, slotDaHora } from '../jogo/motor';

/** TV ao vivo: mostra o que cada emissora está exibindo agora. */
export default function TV({ estado }: { estado: Estado }) {
  const [canalIdx, setCanalIdx] = useState(0);
  const [chiado, setChiado] = useState(false);

  useEffect(() => {
    if (!chiado) return;
    const t = window.setTimeout(() => setChiado(false), 350);
    return () => window.clearTimeout(t);
  }, [chiado]);

  const trocar = (i: number) => {
    if (i === canalIdx) return;
    setCanalIdx(i);
    setChiado(true);
  };

  const canal = estado.canais[canalIdx];
  const h = estado.hora;
  const slot = slotDaHora(h);
  const atual = noAr(h) ? celulaEm(estado, canal, diaSemana(estado), slot) : null;
  const aud = slot >= 0 ? estado.audHoje[slot] : null;
  const g = atual ? GENEROS[atual.p.genero] : null;
  const sigla = canal.nome.split(' ').map((p) => p[0]).join('').slice(0, 3).toUpperCase();

  return (
    <div className="tv">
      <div className="tv__antenas"><span /><span /></div>
      <div className="tv__caixa">
        <div className="tv__tela" style={{ '--cor-canal': canal.cor } as React.CSSProperties}>
          {chiado ? (
            <div className="tv__chiado" />
          ) : !noAr(h) ? (
            <div className="tv__barras">
              {['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'].map((c) => <i key={c} style={{ background: c }} />)}
              <b>FORA DO AR · volta às 06:00</b>
            </div>
          ) : atual && g ? (
            <div className="tv__programa">
              <span className="tv__emoji">{g.emoji}</span>
              <strong className="tv__titulo">{atual.p.titulo}</strong>
              <small>
                {g.nome}
                {atual.p.formato === 'serie' && ` · Ep. ${Math.min(atual.item.episodio, atual.p.episodios)}/${atual.p.episodios}`}
              </small>
              <span className={`tv__classif c${atual.p.classificacao}`}>{atual.p.classificacao === 0 ? 'L' : atual.p.classificacao}</span>
            </div>
          ) : (
            <div className="tv__programa tv__programa--vazio">
              <span className="tv__emoji">📼</span>
              <strong className="tv__titulo">Programação local</strong>
              <small>Horário vazio na grade</small>
            </div>
          )}
          <span className="tv__logo">{sigla}</span>
          {noAr(h) && <span className="tv__aovivo">● AO VIVO {horaTexto(h)}</span>}
          <div className="tv__scan" />
        </div>
        <div className="tv__painel">
          <span className="tv__marca">TVerso</span>
          <div className="tv__botoes">
            {estado.canais.map((c, i) => (
              <button key={c.id} className={`tv__botao ${i === canalIdx ? 'ativo' : ''}`} style={{ '--cor-canal': c.cor } as React.CSSProperties} onClick={() => trocar(i)} aria-label={`Canal ${c.nome}`}>
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="tv__lista">
        {estado.canais.map((c, i) => {
          const cel = noAr(h) ? celulaEm(estado, c, diaSemana(estado), slot) : null;
          const pts = aud?.[c.id] ?? 0;
          const max = Math.max(1, ...Object.values(aud || {}));
          return (
            <button key={c.id} className={`tv__linha ${i === canalIdx ? 'ativo' : ''}`} onClick={() => trocar(i)}>
              <span className="tv__num" style={{ background: c.cor }}>{i + 1}</span>
              <span className="tv__info">
                <strong>{c.nome}{c.jogador && ' (você)'}</strong>
                <small>{noAr(h) ? (cel ? `${GENEROS[cel.p.genero].emoji} ${cel.p.titulo}` : '📼 Programação local') : 'Fora do ar'}</small>
                <span className="tv__barra"><i style={{ width: `${(pts / max) * 100}%`, background: c.cor }} /></span>
              </span>
              <span className="tv__pts">{pts.toFixed(1)}<small>pts</small></span>
            </button>
          );
        })}
      </div>
      <small className="tv__legenda">{SLOTS.length} horas de programação por dia · audiência em pontos (1 ponto = 1% do público)</small>
    </div>
  );
}
