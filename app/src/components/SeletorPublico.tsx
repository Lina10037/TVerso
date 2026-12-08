import { PUBLICOS_CANAL } from '../jogo/dados';
import type { PublicoCanal } from '../jogo/tipos';

/** Público-alvo do canal fechado. TV aberta (e dupla) é sempre livre. */
export default function SeletorPublico({ tipo, publico, onMudar }: { tipo: string; publico?: PublicoCanal; onMudar: (p: PublicoCanal) => void }) {
  const atual = publico || 'livre';
  if (tipo !== 'cabo') return <p className="dica">🌈 Público <strong>livre</strong>: com sinal aberto, a emissora é para toda a família.</p>;
  return (
    <div className="seletor-publico">
      <span>Público do canal:</span>
      <select value={atual} onChange={(e) => {
        const novo = e.target.value as PublicoCanal;
        if (atual !== 'livre' && !confirm(`Trocar o público para ${PUBLICOS_CANAL[novo].nome}? Mudar de público custa 5 de prestígio.`)) return;
        onMudar(novo);
      }}>
        {(Object.keys(PUBLICOS_CANAL) as PublicoCanal[]).map((k) => <option key={k} value={k}>{PUBLICOS_CANAL[k].emoji} {PUBLICOS_CANAL[k].nome}</option>)}
      </select>
      <small>{PUBLICOS_CANAL[atual].desc}</small>
    </div>
  );
}
