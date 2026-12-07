import { useJogo } from '../../jogo/JogoContext';
import { DIAS, horaTexto } from '../../jogo/dados';
import { diaSemana, noAr, semanaDe } from '../../jogo/motor';

const VELOCIDADES = [
  { v: 0, rotulo: '⏸', nome: 'Pausar' },
  { v: 1, rotulo: '▶', nome: 'Normal' },
  { v: 2, rotulo: '▶▶', nome: 'Rápido' },
  { v: 5, rotulo: '▶▶▶', nome: 'Muito rápido' },
];

export default function Relogio() {
  const { estado, setVelocidade } = useJogo();
  if (!estado) return null;
  return (
    <div className="relogio">
      <div className="relogio__tempo">
        <small>Semana {semanaDe(estado)} · {DIAS[diaSemana(estado)]}</small>
        <strong>{noAr(estado.hora) && <span className="relogio__ponto" />}{horaTexto(estado.hora)}</strong>
      </div>
      <div className="relogio__vel">
        {VELOCIDADES.map((x) => (
          <button key={x.v} title={x.nome} className={estado.velocidade === x.v ? 'ativo' : ''} onClick={() => setVelocidade(x.v)} disabled={estado.falido}>
            {x.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}
