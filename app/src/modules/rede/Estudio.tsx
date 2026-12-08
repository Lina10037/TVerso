import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { FonteProvider, useFonte } from '../produtora/fonte';
import EditorProducao from '../produtora/EditorProducao';
import { CartaoProducao, NovaProducao } from '../produtora/AreaProdutora';
import Fundar from './Fundar';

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
    </div>
  );
}

/** Fase 4 da emissora: estúdio próprio para criar programas originais com roteiro. */
export default function Estudio() {
  const { estado } = useJogo();
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  return <FonteProvider modo="estudio"><Conteudo /></FonteProvider>;
}
