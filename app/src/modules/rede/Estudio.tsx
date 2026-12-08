import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { propostasLicenca } from '../../jogo/estudio';
import { ofertasStreaming, venderParaStreaming } from '../../jogo/redes';
import { propostaSaida, resultadoContrato, type Proposta } from '../../jogo/contratos';
import FolhaContrato from '../../components/FolhaContrato';
import { FonteProvider, useFonte } from '../produtora/fonte';
import EditorProducao from '../produtora/EditorProducao';
import { CartaoProducao, NovaProducao } from '../produtora/AreaProdutora';
import Fundar from './Fundar';

/** Licenciar os originais para outras emissoras: taxa agora (mínimo garantido) + royalty a cada exibição. */
function Licenciamento() {
  const { estado, agir } = useJogo();
  const [aberto, setAberto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [folha, setFolha] = useState<Proposta | null>(null);
  if (!estado) return null;
  const originais = (estado.estudio || []).filter((x) => x.programaId && estado.programas[x.programaId]);
  const licencas = (estado.contratosLic || []).filter((k) => k.licenciante.jogador && !k.licenciado.jogador);
  if (!originais.length && !licencas.length) return <div className="vazio">Lance um original na sua emissora para poder licenciar para outras.</div>;
  return (
    <section className="bloco">
      <h3 className="secao-titulo">🤝 Licenciamento e royalties</h3>
      <p className="dica">Venda o direito de exibição dos seus originais para outras emissoras: elas pagam uma <b>taxa de licenciamento</b> na hora (o mínimo garantido) e um <b>royalty</b> a cada exibição. O programa continua seu e também pode passar na sua grade. Em <b>formatos</b> (programas da casa), quem licencia escolhe o próprio apresentador e o tipo de conteúdo, e paga a produção.</p>
      {aviso && <div className="alerta" onClick={() => setAviso(null)}>{aviso}</div>}
      <div className="licencas">
        {originais.map((x) => {
          const r = aberto === x.programaId ? propostasLicenca(estado, x.programaId!) : null;
          return (
            <div key={x.id} className="licenca">
              <strong>{GENEROS[x.genero].emoji} {x.titulo}</strong>
              <small>nota {x.qualidade}</small>
              <button className="botao botao--fantasma" onClick={() => setAberto(aberto === x.programaId ? null : x.programaId!)}>{aberto === x.programaId ? 'Fechar' : 'Ver propostas'}</button>
              {r?.erro && <small className="dica" style={{ flexBasis: '100%' }}>{estado.modo === 'multi' ? 'No multiplayer, outras emissoras compram pela aba Pilotos da função Produtora.' : r.erro}</small>}
              {r?.propostas.map((k) => (
                <div key={k.canal} className="licenca" style={{ flexBasis: '100%' }}>
                  <strong style={{ color: k.cor }}>{k.canalNome}</strong>
                  <small>taxa {dinheiro(k.taxa)} · royalty {dinheiro(k.royalty)}/exibição · {k.exibicoes} exibições (até {dinheiro(k.taxa + k.royalty * k.exibicoes)})</small>
                  <button className="botao botao--principal" onClick={() => setFolha(propostaSaida(estado, x.programaId!, k.canal, k.taxa))}>📄 Negociar contrato</button>
                </div>
              ))}
              {aberto === x.programaId && estado.modo !== 'multi' && ofertasStreaming(estado, x.programaId!).map((o) => (
                <div key={o.rede} className="licenca" style={{ flexBasis: '100%' }}>
                  <strong style={{ color: o.cor }}>▶️ {o.nome} (streaming)</strong>
                  <small>{dinheiro(o.valor)} por {o.dias} dias no catálogo · sem royalty</small>
                  <button className="botao botao--fantasma" onClick={() => setAviso(agir((e) => venderParaStreaming(e, x.programaId!, o.rede, (v) => { e.caixa += v; })) || `"${x.titulo}" vendido para a ${o.nome}!`)}>Vender para o streaming</button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {licencas.length > 0 && (
        <ul className="lista-dados">
          {licencas.map((l) => (
            <li key={l.id}><span>{l.titulo} → {l.licenciado.nome} · {l.feitas}/{l.exibicoes} exibições · {l.status === 'ativo' ? `até ${new Date(l.fim * 86_400_000).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}` : l.status}</span><b className="pos">{dinheiro(resultadoContrato(l))}</b></li>
          ))}
        </ul>
      )}
      {folha && <FolhaContrato proposta={folha} onFechar={() => setFolha(null)} />}
    </section>
  );
}

type AbaEstudio = 'producao' | 'lancados' | 'licencas' | 'nova';

function Conteudo() {
  const f = useFonte();
  const [editando, setEditando] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaEstudio>('producao');
  if (editando) return <EditorProducao id={editando} onVoltar={() => setEditando(null)} />;
  const lista = [...f.producoes].sort((a, b) => b.criadoEm - a.criadoEm);
  const emProducao = lista.filter((p) => p.status !== 'vendida');
  const lancados = lista.filter((p) => p.status === 'vendida');
  return (
    <div className="estudio">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">🎥 Estúdio próprio</small>
          <h2>Produções originais da {f.produtora?.nome}</h2>
          <p>Escreva o roteiro, monte o elenco e a direção, produza o piloto e lance direto na sua grade. Sem intermediário: o programa é seu, pode reprisar e concorre ao Tapete Vermelho.</p>
          <small>Caixa {dinheiro(f.produtora?.caixa || 0)} · prestígio {Math.round(f.produtora?.prestigio || 0)} · elenco fixo: {f.contratados?.length || 0} (não cobram cachê)</small>
        </div>
        <button className="botao botao--principal" onClick={() => setAba('nova')}>➕ Nova produção</button>
      </section>
      <div className="abas">
        <button className={`aba ${aba === 'producao' ? 'ativo' : ''}`} onClick={() => setAba('producao')}>🎬 Em produção ({emProducao.length})</button>
        <button className={`aba ${aba === 'lancados' ? 'ativo' : ''}`} onClick={() => setAba('lancados')}>📺 Lançados ({lancados.length})</button>
        <button className={`aba ${aba === 'licencas' ? 'ativo' : ''}`} onClick={() => setAba('licencas')}>🤝 Licenciamento</button>
        <button className={`aba ${aba === 'nova' ? 'ativo' : ''}`} onClick={() => setAba('nova')}>➕ Nova</button>
      </div>
      {aba === 'nova' && <NovaProducao onCriada={(id) => { setAba('producao'); setEditando(id); }} />}
      {aba === 'producao' && (emProducao.length === 0
        ? <div className="vazio">Nada em produção. <button className="link-botao" onClick={() => setAba('nova')}>Comece uma novela, série, filme ou programa →</button></div>
        : <div className="lista-producoes">{emProducao.map((p) => <CartaoProducao key={p.id} p={p} onEditar={setEditando} />)}</div>)}
      {aba === 'lancados' && (lancados.length === 0
        ? <div className="vazio">Nenhum original lançado ainda. Produza o piloto e lance na emissora.</div>
        : <div className="lista-producoes">{lancados.map((p) => <CartaoProducao key={p.id} p={p} onEditar={setEditando} />)}</div>)}
      {aba === 'licencas' && <Licenciamento />}
    </div>
  );
}

/** Fase 4 da emissora: estúdio próprio para criar programas originais com roteiro. */
export default function Estudio() {
  const { estado } = useJogo();
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  return <FonteProvider modo="estudio"><Conteudo /></FonteProvider>;
}
