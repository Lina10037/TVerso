import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { licenciarPara, propostasLicenca } from '../../jogo/estudio';
import { FonteProvider, useFonte } from '../produtora/fonte';
import EditorProducao from '../produtora/EditorProducao';
import { CartaoProducao, NovaProducao } from '../produtora/AreaProdutora';
import Fundar from './Fundar';

/** Licenciar os originais para outras emissoras: taxa agora (mínimo garantido) + royalty a cada exibição. */
function Licenciamento() {
  const { estado, agir } = useJogo();
  const [aberto, setAberto] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado) return null;
  const originais = (estado.estudio || []).filter((x) => x.programaId && estado.programas[x.programaId]);
  const licencas = estado.licencas || [];
  if (!originais.length && !licencas.length) return null;
  return (
    <section className="bloco">
      <h3 className="secao-titulo">🤝 Licenciamento e royalties</h3>
      <p className="dica">Venda o direito de exibição dos seus originais para outras emissoras: elas pagam uma <b>taxa de licenciamento</b> na hora (o mínimo garantido) e um <b>royalty</b> a cada exibição. O programa continua seu e também pode passar na sua grade. Em <b>formatos</b> (programas da casa), quem licencia escolhe o próprio apresentador e o tipo de conteúdo, e paga a produção.</p>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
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
                  <button className="botao botao--principal" onClick={() => { setMsg(agir((e) => licenciarPara(e, x.programaId!, k.canal)) || 'Licença fechada!'); setAberto(null); }}>Aceitar</button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {licencas.length > 0 && (
        <ul className="lista-dados">
          {licencas.map((l) => (
            <li key={l.id}><span>{estado.programas[l.programaId]?.titulo || 'Programa'} → {l.canalNome} · {l.feitas}/{l.exibicoes} exibições</span><b className="pos">{dinheiro(l.taxa + l.recebido)}</b></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Conteudo() {
  const f = useFonte();
  const [editando, setEditando] = useState<string | null>(null);
  const [nova, setNova] = useState(false);
  if (editando) return <EditorProducao id={editando} onVoltar={() => setEditando(null)} />;
  if (nova) return (
    <div>
      <button className="link-botao" onClick={() => setNova(false)}>← voltar ao estúdio</button>
      <NovaProducao onCriada={(id) => { setNova(false); setEditando(id); }} />
    </div>
  );
  const lista = [...f.producoes].sort((a, b) => b.criadoEm - a.criadoEm);
  return (
    <div className="estudio">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">🎥 Estúdio próprio</small>
          <h2>Produções originais da {f.produtora?.nome}</h2>
          <p>Escreva o roteiro, monte o elenco e a direção, produza o piloto e lance direto na sua grade. Sem intermediário: o programa é seu, pode reprisar e concorre ao Tapete Vermelho.</p>
          <small>Caixa {dinheiro(f.produtora?.caixa || 0)} · prestígio {Math.round(f.produtora?.prestigio || 0)} · elenco fixo: {f.contratados?.length || 0} (não cobram cachê)</small>
        </div>
        <button className="botao botao--principal" onClick={() => setNova(true)}>➕ Nova produção</button>
      </section>
      {lista.length === 0 ? <div className="vazio">Nenhuma produção ainda. Comece uma novela, série, filme ou programa da casa.</div> : (
        <div className="lista-producoes">{lista.map((p) => <CartaoProducao key={p.id} p={p} onEditar={setEditando} />)}</div>
      )}
      <Licenciamento />
    </div>
  );
}

/** Fase 4 da emissora: estúdio próprio para criar programas originais com roteiro. */
export default function Estudio() {
  const { estado } = useJogo();
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  return <FonteProvider modo="estudio"><Conteudo /></FonteProvider>;
}
