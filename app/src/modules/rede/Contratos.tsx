import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { encerrarContrato, propostaRenovacao, resultadoContrato, type ContratoLicenca, type Proposta } from '../../jogo/contratos';
import { dataTexto } from '../../jogo/tempo';
import FolhaContrato from '../../components/FolhaContrato';
import LogoEmissora from '../../components/LogoEmissora';
import Fundar from './Fundar';

/** Todos os contratos de licença: vigência, vencimento, renovação e a folha de cada um. */
export default function Contratos() {
  const { estado, agir } = useJogo();
  const [folha, setFolha] = useState<{ p?: Proposta; k?: ContratoLicenca } | null>(null);
  const [filtro, setFiltro] = useState<'ativos' | 'vencidos' | 'todos'>('ativos');
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  const lista = estado.contratosLic || [];
  const pedidos = lista.filter((k) => k.pedidoRenovacao && k.status === 'vencido');
  const vencendo = lista.filter((k) => k.status === 'ativo' && k.fim - estado.dia <= 7);
  const mostrar = lista.filter((k) => filtro === 'todos' || (filtro === 'ativos' ? k.status === 'ativo' : k.status !== 'ativo'));
  const total = lista.reduce((t, k) => t + resultadoContrato(k), 0);

  const linha = (k: ContratoLicenca) => {
    const resta = k.fim - estado.dia;
    const voce = k.licenciante.jogador && !k.licenciado.jogador ? 'cede' : 'exibe';
    const outra = voce === 'cede' ? k.licenciado : k.licenciante;
    const r = resultadoContrato(k);
    return (
      <div key={k.id} className={`contrato-linha ${k.status}`}>
        <LogoEmissora canal={{ nome: outra.nome, cor: outra.cor, logo: outra.logo }} tamanho={34} />
        <div className="contrato-linha__txt">
          <strong>{k.emoji} {k.titulo}</strong>
          <small>{voce === 'cede' ? `Você licenciou para ${outra.nome}` : `Licenciado de ${outra.nome}`} · {k.modelo === 'royalty' ? `royalty ${dinheiro(k.royalty)}/exib.` : 'licença paga'} · {k.feitas}/{k.exibicoes} exib.</small>
          <small className={k.status === 'ativo' ? (resta <= 7 ? 'neg' : '') : 'neg'}>
            {k.status === 'ativo' ? `Vence em ${dataTexto(k.fim, false)} (${resta} dias)` : k.status === 'vencido' ? `Venceu em ${dataTexto(k.fim, false)} · renovação possível até ${dataTexto(k.fim + 7, false)}` : 'Encerrado'}
            {' · '}<b className={r >= 0 ? 'pos' : 'neg'}>{r >= 0 ? 'lucro' : 'custo'} {dinheiro(Math.abs(r))}</b>
          </small>
        </div>
        <div className="contrato-linha__acoes">
          <button className="botao botao--fantasma" onClick={() => setFolha({ k })}>📄 Folha</button>
          {k.status !== 'encerrado' && (k.licenciado.jogador || k.pedidoRenovacao) && (
            <button className="botao botao--principal" onClick={() => { const p = propostaRenovacao(estado, k.id); if (p) setFolha({ p }); }}>🔁 Renovar</button>
          )}
          {k.status === 'ativo' && <button className="botao botao--fantasma perigo" onClick={() => { if (confirm(`Encerrar o contrato de "${k.titulo}" antes do prazo? Não há reembolso e o programa sai do acervo de quem exibe.`)) agir((e) => encerrarContrato(e, k.id)); }}>Encerrar</button>}
        </div>
      </div>
    );
  };

  return (
    <div className="contratos">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">📜 Contratos</small>
          <h2>Contratos de licença</h2>
          <p>Toda licença tem validade, valores e direitos (exibição na aberta ou no cabo, reprises, exclusividade, venda de produtos, streaming). Quando vence, o programa sai da grade: renove (e renegocie) em até 7 dias, ou deixe acabar.</p>
          <small>{lista.filter((k) => k.status === 'ativo').length} ativos · resultado de todos os contratos: <b className={total >= 0 ? 'pos' : 'neg'}>{dinheiro(total)}</b></small>
        </div>
      </section>

      {pedidos.length > 0 && (
        <section className="bloco">
          <h3 className="secao-titulo">🔁 Querem renovar</h3>
          {pedidos.map((k) => (
            <div key={k.id} className="alerta alerta--bom">
              {k.licenciado.nome} quer renovar "{k.titulo}" e oferece {dinheiro(k.pedidoRenovacao!)}.
              <button className="botao botao--principal" onClick={() => { const p = propostaRenovacao(estado, k.id); if (p) setFolha({ p }); }}>Negociar</button>
            </div>
          ))}
        </section>
      )}
      {vencendo.length > 0 && (
        <section className="bloco">
          <h3 className="secao-titulo">⏳ Vencendo nos próximos 7 dias</h3>
          {vencendo.map(linha)}
        </section>
      )}

      <div className="abas">
        {(['ativos', 'vencidos', 'todos'] as const).map((f) => <button key={f} className={`aba ${filtro === f ? 'ativo' : ''}`} onClick={() => setFiltro(f)}>{f === 'ativos' ? '✅ Ativos' : f === 'vencidos' ? '📁 Vencidos e encerrados' : '📚 Todos'}</button>)}
      </div>
      {mostrar.length === 0 ? <div className="vazio">Nenhum contrato aqui. Os contratos nascem no Mercado, em Pilotos e no licenciamento do Estúdio.</div> : mostrar.map(linha)}

      {folha && <FolhaContrato proposta={folha.p} contrato={folha.k} onFechar={() => setFolha(null)} />}
    </div>
  );
}
