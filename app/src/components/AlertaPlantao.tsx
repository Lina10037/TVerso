import { useEffect, useRef } from 'react';
import { useJogo } from '../jogo/JogoContext';
import { EQUIPES, type TipoEquipe } from '../jogo/plantao';
import { agoraAbs, enviarEquipe, fator, ignorarPlantao } from '../jogo/motor';
import { dinheiro } from '../jogo/dados';
import { efeito as somEfeito } from '../jogo/som';

/** Tela de alerta do plantão: aparece quando acontece algo importante. */
export default function AlertaPlantao({ onIrRedacao }: { onIrRedacao?: () => void }) {
  const { estado, agir } = useJogo();
  const p = estado?.redacao?.ativo;
  const tocou = useRef<string | null>(null);
  const mostrar = !!p && !p.equipe && estado?.redacao?.ignorado !== p.id && estado?.canais.some((c) => c.jogador);
  useEffect(() => {
    if (mostrar && p && tocou.current !== p.id) { tocou.current = p.id; somEfeito('sirene'); }
  }, [mostrar, p]);
  if (!estado || !p || !mostrar) return null;
  const resta = Math.max(0, p.expira - agoraAbs(estado));
  const feitas = estado.pesquisa?.feitas || [];
  return (
    <div className="modal plantao-modal">
      <div className="modal__caixa plantao">
        <div className="plantao__faixa">🚨 PLANTÃO · URGENTE 🚨</div>
        <span className="plantao__emoji">{p.emoji}</span>
        <h2>{p.titulo}</h2>
        <p>{p.editoria} · gravidade {'🔴'.repeat(p.gravidade)}{'⚪'.repeat(3 - p.gravidade)} · a notícia esfria em <b>{resta} min</b></p>
        <p className="dica">Mande uma equipe: quem chega primeiro dá o furo, entra ao vivo (a audiência dispara por alguns minutos) e ganha uma matéria exclusiva para o telejornal.</p>
        <div className="plantao__equipes">
          {(Object.keys(EQUIPES) as TipoEquipe[]).map((t) => {
            const eq = EQUIPES[t];
            const bloqueada = eq.requer && !feitas.includes(eq.requer);
            return (
              <button key={t} className="tipo" disabled={!!bloqueada} onClick={() => agir((e) => enviarEquipe(e, t))}>
                <strong>{eq.emoji} {eq.nome}</strong>
                <small>~{eq.minutos} min · qualidade {eq.qualidade}{bloqueada ? ' · pesquise o helicóptero no laboratório' : ''}</small>
                <b className="preco">{dinheiro(Math.round(eq.custo * fator(estado) / 1000) * 1000)}</b>
              </button>
            );
          })}
        </div>
        <div className="botoes-linha">
          <button className="botao botao--fantasma" onClick={() => agir(ignorarPlantao)}>Ignorar</button>
          {onIrRedacao && <button className="botao botao--fantasma" onClick={() => { agir(ignorarPlantao); onIrRedacao(); }}>Abrir a redação</button>}
        </div>
      </div>
    </div>
  );
}
