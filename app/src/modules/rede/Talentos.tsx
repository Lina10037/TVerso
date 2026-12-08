import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { jogadorDe } from '../../jogo/motor';
import { porId } from '../../jogo/talentos';
import { MAX_ELENCO, contratarTalento, demitirTalento, salarioDe } from '../../jogo/estudio';
import BuscaTalentos, { CartaoTalento } from '../produtora/BuscaTalentos';
import Fundar from './Fundar';

/** Fase 3 da emissora: elenco fixo. Talentos aceitam, recusam ou fazem contraproposta conforme o prestígio. */
export default function Talentos() {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  const eu = jogadorDe(estado);
  const elenco = eu.contratados || [];
  const folha = elenco.reduce((t, k) => t + k.salario, 0);

  const contratar = (id: string) => {
    let r: ReturnType<typeof contratarTalento> = {};
    agir((e) => { r = contratarTalento(e, id); return r.erro || (r.contra ? 'contra' : null); });
    if (r.contra) {
      if (!window.confirm(`${r.msg}\n\nSalário semanal ficaria ${dinheiro(salarioDe(r.contra))}. Aceitar a contraproposta?`)) return setMsg('Contraproposta recusada.');
      agir((e) => { r = contratarTalento(e, id, true); return r.erro || null; });
    }
    setMsg(r.erro || r.msg || null);
  };

  return (
    <div className="talentos-rede">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">⭐ Elenco fixo</small>
          <h2>Talentos da {eu.nome}</h2>
          <p>Contrate apresentadores, atores, diretores e roteiristas com salário semanal (3 cachês). Quem é do elenco fixo não cobra cachê nas produções do seu estúdio. Apresentadores dão +6% de audiência aos programas da casa, e estrelas (fama 70+) somam prestígio toda semana.</p>
          <p>Talentos famosos exigem prestígio. Se estiver perto, eles fazem <b>contraproposta</b> pedindo mais; se estiver longe, recusam.</p>
          <small>{elenco.length}/{MAX_ELENCO} contratados · folha semanal {dinheiro(folha)} · prestígio {Math.round(eu.prestigio)}</small>
        </div>
      </section>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      {elenco.length > 0 && (
        <section className="bloco">
          <h3 className="secao-titulo">Contratados</h3>
          <div className="lista-talentos">
            {elenco.map((k) => {
              const t = porId(k.talento);
              return t ? (
                <CartaoTalento key={k.talento} t={t} acao={
                  <>
                    <small>{dinheiro(k.salario)}/semana</small>
                    <button className="botao botao--fantasma perigo" onClick={() => { if (confirm(`Demitir ${t.nome}? A rescisão custa ${dinheiro(k.salario * 2)}.`)) setMsg(agir((e) => demitirTalento(e, k.talento)) || 'Contrato encerrado.'); }}>Demitir</button>
                  </>
                } />
              ) : null;
            })}
          </div>
        </section>
      )}
      <section className="bloco">
        <h3 className="secao-titulo">Banco de talentos</h3>
        <BuscaTalentos categoria="apresentador" trocarCategoria prestigio={eu.prestigio} onEscolher={(t) => contratar(t.id)} />
      </section>
    </div>
  );
}
