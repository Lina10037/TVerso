import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { TRANSMISSORES, bonusConcessao, dinheiro, precoConcessao } from '../../jogo/dados';
import {
  MIN_GRADE, NOME_TIPO, colocarNoAr, comprarConcessao, comprarTransmissor, contratarOperadora, fator, horasProgramadas,
  jogadorDe, numerosLivres, precoCarregamento, requisitos, temAberta, temCabo,
} from '../../jogo/motor';

/** Passo a passo para colocar a emissora no ar. */
export default function Implantacao() {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return null;
  const eu = jogadorDe(estado);
  const f = fator(estado);
  const reqs = requisitos(estado);
  const prontos = reqs.filter((r) => r.ok).length;
  const tudoOk = prontos === reqs.length;
  const preenchidos = horasProgramadas(estado, eu) * 60;
  const fazer = (acao: Parameters<typeof agir>[0], ok: string) => setMsg(agir(acao) || ok);

  return (
    <section className="implantacao">
      <div className="implantacao__cab">
        <div>
          <span className="selo selo--vermelho">FORA DO AR</span>
          <h2>Implantação da {eu.nome}</h2>
          <p>{NOME_TIPO[eu.tipo]} · caixa {dinheiro(eu.caixa)} · {prontos}/{reqs.length} etapas concluídas</p>
        </div>
        <span className="progresso implantacao__barra"><i style={{ width: `${(prontos / reqs.length) * 100}%` }} /></span>
      </div>

      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <div className="passos">
        {temAberta(eu) && (
          <div className={`passo ${eu.concessao ? 'ok' : ''}`}>
            <h3>{eu.concessao ? '✅' : '1️⃣'} Concessão de canal</h3>
            {eu.concessao ? <p>Você opera o <strong>canal {eu.numero}</strong>.</p> : (
              <>
                <p>Escolha um número livre. VHF (2–13) tem +5% de cobertura e custa mais. Os rivais já ocupam alguns canais.</p>
                <div className="numeros">
                  {numerosLivres(estado).map((n) => (
                    <button key={n} className="numero" onClick={() => fazer((e) => comprarConcessao(e, n), `Concessão do canal ${n} aprovada!`)}>
                      <strong>{n}</strong>
                      <small>{n <= 13 ? 'VHF' : 'UHF'}{bonusConcessao(n) ? ' +5%' : ''}</small>
                      <small>{dinheiro(Math.round(precoConcessao(n) * f / 1000) * 1000)}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {temAberta(eu) && (
          <div className={`passo ${eu.transmissor ? 'ok' : ''}`}>
            <h3>{eu.transmissor ? '✅' : '2️⃣'} Transmissor</h3>
            {eu.transmissor ? <p>{TRANSMISSORES.find((t) => t.id === eu.transmissor)?.nome}: cobertura de <strong>{Math.round(eu.cobertura * 100)}%</strong> da região.</p> : (
              <div className="opcoes-linha">
                {TRANSMISSORES.map((t) => (
                  <button key={t.id} className="tipo" onClick={() => fazer((e) => comprarTransmissor(e, t.id), `${t.nome} instalado!`)}>
                    <strong>{t.nome}</strong>
                    <small>Cobertura inicial {Math.round(t.cobertura * 100)}%</small>
                    <b className="preco">{dinheiro(Math.round(t.preco * f / 1000) * 1000)}</b>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {temCabo(eu) && (
          <div className={`passo ${eu.contratoCabo ? 'ok' : ''}`}>
            <h3>{eu.contratoCabo ? '✅' : '🛰️'} Operadora de cabo (headend)</h3>
            {eu.contratoCabo ? <p>Seu canal está no pacote, com <strong>{eu.assinantes.toFixed(2)} mi</strong> de assinantes.</p> : (
              <>
                <p>Pague a taxa de carregamento para a operadora colocar seu canal no pacote dos assinantes.</p>
                <button className="botao botao--principal" onClick={() => fazer(contratarOperadora, 'Contrato com a operadora assinado!')}>
                  Assinar contrato · {dinheiro(precoCarregamento(estado))}
                </button>
              </>
            )}
          </div>
        )}

        <div className={`passo ${preenchidos >= MIN_GRADE ? 'ok' : ''}`}>
          <h3>{preenchidos >= MIN_GRADE ? '✅' : '📺'} Programação</h3>
          <p>Compre filmes e séries ou contrate programas da casa no Mercado. Depois monte a grade: pelo menos <strong>{MIN_GRADE / 60}h programadas</strong> na semana, uma média de 12h por dia ({Math.floor(preenchidos / 60)}h até agora).</p>
          <div className="botoes-linha">
            <Link className="botao botao--fantasma" to="/painel/mercado">🛒 Ir ao Mercado ({eu.acervo.length} no acervo)</Link>
            <Link className="botao botao--fantasma" to="/painel/grade">📅 Montar grade</Link>
          </div>
          <span className="progresso"><i style={{ width: `${Math.min(100, (preenchidos / MIN_GRADE) * 100)}%` }} /></span>
        </div>
      </div>

      <button className="botao botao--principal botao--grande" disabled={!tudoOk} onClick={() => fazer(colocarNoAr, '📡 Sua emissora está no ar!')}>
        {tudoOk ? '📡 COLOCAR NO AR' : `Faltam ${reqs.length - prontos} etapa(s) para entrar no ar`}
      </button>
    </section>
  );
}
