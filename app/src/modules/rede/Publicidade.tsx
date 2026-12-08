import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { FAIXAS, dinheiro } from '../../jogo/dados';
import { aceitarContrato, jogadorDe } from '../../jogo/motor';
import { dataTexto } from '../../jogo/tempo';
import { Link } from 'react-router-dom';
import Fundar from './Fundar';



export default function Publicidade() {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return <Fundar />;
  const eu = jogadorDe(estado);

  return (
    <div className="publicidade">
      <section className="bloco">
        <h3 className="secao-titulo">📺 Intervalos comerciais</h3>
        <p className="dica">
          Os anúncios ficam na grade. Pode ser em intervalos que interrompem o programa (ele volta depois, sem mudar o roteiro) ou numa hora inteira de anúncios em blocos.
          Cada anúncio tem duração real, rende dinheiro pela audiência do momento e tem uma "atenção": os chatos fazem o público trocar de canal. Acima de 12 min por hora, a audiência cai.
        </p>
        <Link className="botao botao--fantasma" to="/painel/grade">📅 Ajustar intervalos na grade</Link>
      </section>

      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <section className="bloco">
        <h3 className="secao-titulo">🤝 Contratos ativos ({eu.contratos.length}/6)</h3>
        <p className="dica">Para cumprir um contrato, coloque um anúncio desse anunciante na grade, na faixa do contrato. Cada vez que ele passar com a audiência mínima, conta uma exibição e o contrato paga o valor combinado. Se o prazo vencer, você paga multa.</p>
        {eu.contratos.length === 0 ? <div className="vazio">Nenhum contrato ativo.</div> : (
          <ul className="contratos">
            {eu.contratos.map((k) => (
              <li key={k.id}>
                <div><strong>{k.anunciante}</strong><small>{FAIXAS[k.faixa].nome} · mín. {k.minPontos} pts · {dinheiro(k.valor)}/exib. · vence em {dataTexto(k.prazoDia, false)}</small></div>
                <span className="progresso"><i style={{ width: `${(k.feitos / k.total) * 100}%` }} /></span>
                <small>{k.feitos}/{k.total}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bloco">
        <h3 className="secao-titulo">📨 Ofertas de anunciantes</h3>
        {estado.ofertas.length === 0 ? <div className="vazio">Nenhuma oferta no momento.</div> : (
          <div className="cartoes">
            {estado.ofertas.map((k) => (
              <div key={k.id} className="cartao-prog">
                <strong>{k.anunciante}</strong>
                <small>{FAIXAS[k.faixa].nome}</small>
                <ul className="lista-dados">
                  <li><span>Audiência mínima</span><b>{k.minPontos} pts</b></li>
                  <li><span>Exibições</span><b>{k.total}</b></li>
                  <li><span>Paga por exibição</span><b>{dinheiro(k.valor)}</b></li>
                  <li><span>Total</span><b>{dinheiro(k.valor * k.total)}</b></li>
                  <li><span>Prazo</span><b>{k.prazoDia - estado.dia} dias</b></li>
                  <li><span>Multa</span><b className="neg">{dinheiro(k.multa)}</b></li>
                </ul>
                <button className="botao botao--principal" onClick={() => setMsg(agir((e) => aceitarContrato(e, k.id)) || `Contrato com ${k.anunciante} assinado!`)}>
                  Assinar contrato
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
