import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { campanhaAssinantes, custoCampanha, custoExpansao, emprestimo, expandirSinal, jogadorDe, passoEmprestimo, temAberta, temCabo } from '../../jogo/motor';
import type { Categoria } from '../../jogo/tipos';
import Fundar from './Fundar';

const NOMES: Record<Categoria, string> = {
  comerciais: 'Comerciais', patrocinio: 'Patrocínios', assinaturas: 'Assinaturas', licencas: 'Compra de programas',
  producao: 'Produções da casa', custosFixos: 'Custos fixos', multas: 'Multas', juros: 'Juros', investimentos: 'Investimentos', emprestimos: 'Empréstimos',
};

export default function Financas() {
  const { estado, agir, apagar } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return <Fundar />;
  const eu = jogadorDe(estado);
  const linhas = (Object.keys(NOMES) as Categoria[]).filter((k) => eu.fin[k]);
  const total = linhas.filter((k) => k !== 'emprestimos').reduce((t, k) => t + (eu.fin[k] || 0), 0);

  return (
    <div className="financas">
      <div className="indicadores">
        <div className="indicador"><small>Caixa</small><strong className={eu.caixa < 0 ? 'neg' : ''}>{dinheiro(eu.caixa)}</strong></div>
        <div className="indicador"><small>Resultado da semana</small><strong className={total < 0 ? 'neg' : 'pos'}>{dinheiro(total)}</strong></div>
        <div className="indicador"><small>Empréstimo</small><strong>{dinheiro(eu.emprestimo)}</strong><em>juros 2%/semana</em></div>
      </div>

      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <div className="duas-colunas">
        <section className="bloco">
          <h3 className="secao-titulo">🧾 Semana atual</h3>
          {linhas.length === 0 ? <div className="vazio">Sem movimentações ainda.</div> : (
            <ul className="lista-dados">
              {linhas.map((k) => (
                <li key={k}><span>{NOMES[k]}</span><b className={(eu.fin[k] || 0) < 0 ? 'neg' : 'pos'}>{dinheiro(eu.fin[k] || 0)}</b></li>
              ))}
            </ul>
          )}
          <p className="dica">No fechamento de domingo são cobrados os custos fixos (equipe, estúdio e manutenção do sinal){eu.tipo === 'cabo' && ' e recebidas as assinaturas'}.</p>
        </section>

        <section className="bloco">
          <h3 className="secao-titulo">🏗️ Investimentos</h3>
          {temAberta(eu) && (
            <div className="acao-inv">
              <div><strong>📡 Novas antenas</strong><small>+10% de cobertura (hoje {Math.round(eu.cobertura * 100)}%). Aumenta o custo fixo semanal.</small></div>
              <button className="botao botao--principal" disabled={eu.cobertura >= 1 || !eu.transmissor} onClick={() => setMsg(agir(expandirSinal))}>{dinheiro(custoExpansao(estado))}</button>
            </div>
          )}
          {temCabo(eu) && (
            <div className="acao-inv">
              <div><strong>📣 Campanha de assinaturas</strong><small>Mais assinantes no pacote (hoje {eu.assinantes.toFixed(2)} mi).</small></div>
              <button className="botao botao--principal" disabled={!eu.contratoCabo} onClick={() => setMsg(agir(campanhaAssinantes))}>{dinheiro(custoCampanha(estado))}</button>
            </div>
          )}
          {estado.modo === 'multi' ? (
            <div className="acao-inv"><div><strong>🏦 Empréstimo bancário</strong><small>No multiplayer o banco ainda não abriu: o caixa fica no servidor e só cresce com o resultado da emissora.</small></div></div>
          ) : <div className="acao-inv">
            <div><strong>🏦 Empréstimo bancário</strong><small>Até {dinheiro(5 * passoEmprestimo(estado))}. Juros de 2% por semana.</small></div>
            <div className="botoes-linha">
              <button className="botao botao--fantasma" onClick={() => setMsg(agir((e) => emprestimo(e, passoEmprestimo(e))))}>Pegar {dinheiro(passoEmprestimo(estado))}</button>
              <button className="botao botao--fantasma" disabled={eu.emprestimo <= 0} onClick={() => setMsg(agir((e) => emprestimo(e, -passoEmprestimo(e))))}>Pagar {dinheiro(passoEmprestimo(estado))}</button>
            </div>
          </div>}
        </section>
      </div>

      <section className="bloco">
        <h3 className="secao-titulo">📚 Semanas anteriores</h3>
        {estado.historico.length === 0 ? <div className="vazio">Nenhuma semana fechada ainda.</div> : (
          <ul className="lista-dados">
            {[...estado.historico].reverse().slice(0, 10).map((s) => (
              <li key={s.semana}>
                <span>Semana {s.semana} · {s.canais[eu.id]?.pontos.toFixed(1)} pts</span>
                <b className={(s.canais[eu.id]?.resultado || 0) < 0 ? 'neg' : 'pos'}>{dinheiro(s.canais[eu.id]?.resultado || 0)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button className="botao botao--fantasma perigo" onClick={() => { if (confirm('Apagar sua emissora e começar do zero? Isso não pode ser desfeito.')) apagar(); }}>
        Recomeçar do zero
      </button>
    </div>
  );
}
