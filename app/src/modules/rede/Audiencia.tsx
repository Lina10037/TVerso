import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, HORAS } from '../../jogo/dados';
import { diaSemana, itemNoMinuto } from '../../jogo/motor';
import { hhmm } from '../../jogo/tempo';
import Fundar from './Fundar';

export default function Audiencia() {
  const { estado } = useJogo();
  const [dia, setDia] = useState<'hoje' | 'ontem'>('hoje');
  if (!estado) return <Fundar />;
  const dados = dia === 'hoje' ? estado.audHoje : estado.audOntem;
  const d = dia === 'hoje' ? diaSemana(estado) : (diaSemana(estado) + 6) % 7;

  return (
    <div className="audiencia">
      <div className="abas">
        <button className={`aba ${dia === 'hoje' ? 'ativo' : ''}`} onClick={() => setDia('hoje')}>Hoje</button>
        <button className={`aba ${dia === 'ontem' ? 'ativo' : ''}`} onClick={() => setDia('ontem')}>Ontem</button>
      </div>

      <div className="bloco tabela-rolagem">
        <table className="tabela">
          <thead>
            <tr>
              <th>Hora</th>
              {estado.canais.map((c) => <th key={c.id} style={{ color: c.cor }}>{c.nome}</th>)}
            </tr>
          </thead>
          <tbody>
            {HORAS.map((h) => {
              const reg = dados[h];
              const lider = reg ? Object.entries(reg).sort((a, b) => b[1] - a[1])[0]?.[0] : null;
              return (
                <tr key={h}>
                  <td>{hhmm(h * 60)}</td>
                  {estado.canais.map((c) => {
                    const pos = c.noAr ? itemNoMinuto(estado, c, d, h * 60 + 30) : null;
                    const cel = pos?.p ? pos : null;
                    return (
                      <td key={c.id} className={lider === c.id ? 'lider' : ''}>
                        <b>{reg ? (reg[c.id] ?? 0).toFixed(1) : '—'}</b>
                        {cel && <small>{GENEROS[cel.p.genero].emoji} {cel.p.titulo}</small>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="bloco">
        <h3 className="secao-titulo">📈 Média semanal (pontos)</h3>
        {estado.historico.length === 0 ? <div className="vazio">O primeiro fechamento acontece na virada de domingo para segunda.</div> : (
          <div className="historico">
            {estado.historico.slice(-8).map((sem) => {
              const max = Math.max(1, ...Object.values(sem.canais).map((x) => x.pontos));
              return (
                <div key={sem.semana} className="historico__sem">
                  <small>Sem. {sem.semana}</small>
                  {estado.canais.map((c) => (
                    <span key={c.id} className="historico__barra">
                      <i style={{ width: `${((sem.canais[c.id]?.pontos || 0) / max) * 100}%`, background: c.cor }} />
                      <b>{(sem.canais[c.id]?.pontos || 0).toFixed(1)}</b>
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
