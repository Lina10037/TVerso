import { useJogo } from '../../jogo/JogoContext';
import { semanaDe } from '../../jogo/motor';
import { dataTexto, fusoDaRegiao, hhmm } from '../../jogo/tempo';

/** Relógio do jogo: data e hora reais da região. */
export default function Relogio() {
  const { estado } = useJogo();
  if (!estado) return null;
  const fuso = fusoDaRegiao(estado.regiao) === 'America/Manaus' ? 'Horário de Manaus' : 'Horário de Brasília';
  return (
    <div className="relogio">
      <div className="relogio__tempo">
        <small>{dataTexto(estado.dia)} · semana {semanaDe(estado)}</small>
        <strong><span className="relogio__ponto" />{hhmm(estado.minuto)}</strong>
      </div>
      <span className="relogio__aovivo" title={fuso}>● AO VIVO<small>{fuso}</small></span>
    </div>
  );
}
