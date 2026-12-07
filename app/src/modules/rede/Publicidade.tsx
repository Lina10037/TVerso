import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { FAIXAS, dinheiro } from '../../jogo/dados';
import { aceitarContrato, jogadorDe } from '../../jogo/motor';
import Fundar from './Fundar';

const NIVEIS = [
  { nome: 'Poucos comerciais', desc: 'Menos receita (x0,5), público um pouco mais fiel (+5%).' },
  { nome: 'Normal', desc: 'Equilíbrio entre receita e audiência.' },
  { nome: 'Muitos comerciais', desc: 'Mais receita (x1,5), mas o público troca de canal (−10%).' },
];

export default function Publicidade() {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return <Fundar />;
  const eu = jogadorDe(estado);

  return (
    <div className="publicidade">
      <section className="bloco">
        <h3 className="secao-titulo">📺 Intervalos comerciais</h3>
        <div className="tipos">
          {NIVEIS.map((n, i) => (
            <button key={n.nome} className={`tipo ${eu.nivelComercial === i ? 'ativo' : ''}`} onClick={() => agir((e) => { jogadorDe(e).nivelComercial = i as 0 | 1 | 2; })}>
              <strong>{n.nome}</strong>
              <small>{n.desc}</small>
            </button>
          ))}
        </div>
      </section>

      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <section className="bloco">
        <h3 className="secao-titulo">🤝 Contratos ativos ({eu.contratos.length}/6)</h3>
        <p className="dica">O contrato é cumprido automaticamente: cada hora da faixa em que sua audiência atingir o mínimo conta uma exibição (1 contrato por hora). Se o prazo vencer, você paga multa.</p>
        {eu.contratos.length === 0 ? <div className="vazio">Nenhum contrato ativo.</div> : (
          <ul className="contratos">
            {eu.contratos.map((k) => (
              <li key={k.id}>
                <div><strong>{k.anunciante}</strong><small>{FAIXAS[k.faixa].nome} · mín. {k.minPontos} pts · {dinheiro(k.valor)}/exib. · vence no dia {k.prazoDia + 1} (hoje: {estado.dia + 1})</small></div>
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
