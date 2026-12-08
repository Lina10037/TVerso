import { useEffect, useState } from 'react';
import { destravar, mudarSom, ouvirSom, prefsSom } from '../jogo/som';

/** Botão do topo: liga/desliga música de fundo e efeitos da TV, com volume. */
export default function BotaoSom() {
  const [, setV] = useState(0);
  const [aberto, setAberto] = useState(false);
  useEffect(() => ouvirSom(() => setV((v) => v + 1)), []);
  const p = prefsSom();
  const ligado = p.musica || p.efeitos;
  return (
    <div className="botao-som">
      <button className="botao-som__btn" onClick={() => { destravar(); setAberto(!aberto); }} aria-label="Som">{ligado ? '🔊' : '🔇'}</button>
      {aberto && (
        <div className="botao-som__painel">
          <label><input type="checkbox" checked={p.musica} onChange={(e) => { destravar(); mudarSom({ musica: e.target.checked }); }} /> 🎵 Música de fundo</label>
          <input type="range" min={0} max={1} step={0.05} value={p.volMusica} onChange={(e) => mudarSom({ volMusica: +e.target.value })} />
          <label><input type="checkbox" checked={p.efeitos} onChange={(e) => { destravar(); mudarSom({ efeitos: e.target.checked }); }} /> 📺 Sons da TV e efeitos</label>
          <input type="range" min={0} max={1} step={0.05} value={p.volEfeitos} onChange={(e) => mudarSom({ volEfeitos: +e.target.value })} />
          <small>Cada gênero tem seu som: ação com tiros e correria, terror com coração batendo, sitcom com risadas, esporte com torcida…</small>
        </div>
      )}
    </div>
  );
}
