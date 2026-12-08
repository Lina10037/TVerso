import { useEffect, useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { atualizarPilotos, listarPilotos, propostaPiloto, type Proposta } from '../../jogo/contratos';
import { porId } from '../../jogo/talentos';
import { dataTexto, duracaoTexto } from '../../jogo/tempo';
import FolhaContrato from '../../components/FolhaContrato';
import LogoEmissora from '../../components/LogoEmissora';
import Fundar from './Fundar';

/** Pilotos das produtoras: assista ao resumo, veja o elenco e negocie o contrato. */
export default function Pilotos() {
  const { estado, agir } = useJogo();
  const semPilotos = !!estado && !estado.pilotos;
  useEffect(() => { if (semPilotos) agir((e) => { atualizarPilotos(e); }); }, [semPilotos, agir]);
  const [folha, setFolha] = useState<Proposta | null>(null);
  const [nicho, setNicho] = useState<'todos' | 'serie' | 'filme' | 'casa'>('todos');
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  const pilotos = listarPilotos(estado).filter((p) => nicho === 'todos' || GENEROS[p.genero].formato === nicho);
  return (
    <div className="pilotos">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">🎬 Pilotos de produtoras</small>
          <h2>Produções procurando emissora</h2>
          <p>As produtoras gravam o piloto e oferecem para as emissoras. Leia a ideia, veja o elenco e a nota, e negocie o contrato: modelo de pagamento, validade e direitos. Novos pilotos chegam todo dia; cada um fica disponível por poucos dias.</p>
        </div>
      </section>
      <div className="abas">
        {([['todos', '✨ Todos'], ['serie', '📺 Séries e novelas'], ['filme', '🎞️ Filmes'], ['casa', '🎤 Programas']] as const).map(([id, nome]) => (
          <button key={id} className={`aba ${nicho === id ? 'ativo' : ''}`} onClick={() => setNicho(id)}>{nome}</button>
        ))}
      </div>
      {pilotos.length === 0 && <div className="vazio">Nenhum piloto agora. Volte amanhã.</div>}
      <div className="cartoes">
        {pilotos.map((p) => {
          const g = GENEROS[p.genero];
          return (
            <div key={p.id} className={`cartao-prog piloto ${p.proprio ? 'piloto--meu' : ''}`}>
              <div className="piloto__poster" style={{ background: `linear-gradient(160deg, ${p.cor}, #0b1020)` }}>
                <span>{g.emoji}</span>
                <b>{p.titulo}</b>
              </div>
              <div className="piloto__produtora">
                <LogoEmissora canal={{ nome: p.produtora, cor: p.cor, logo: p.logo }} tamanho={24} />
                <small>{p.produtora}{p.proprio ? ' (sua produtora)' : ''}</small>
              </div>
              <small>{g.nome} · {p.episodios > 1 ? `${p.episodios} eps de ` : ''}{duracaoTexto(p.duracao)}</small>
              <p className="piloto__logline">"{p.logline}"</p>
              <div className="qualidade"><span>Nota do piloto</span><span className="progresso"><i style={{ width: `${p.qualidade}%` }} /></span><b>{p.qualidade}</b></div>
              <small>🎭 {p.elenco.map((id) => porId(id)?.nome).filter(Boolean).join(', ') || 'elenco a definir'}</small>
              <small>Pedido: <b>{dinheiro(p.pedidoEp)}</b>{p.episodios > 1 ? ' por episódio' : ''} · disponível até {dataTexto(p.expira, false)}</small>
              <button className="botao botao--principal" onClick={() => { const x = propostaPiloto(estado, p.id); if (x) setFolha(x); }}>📄 Negociar contrato</button>
            </div>
          );
        })}
      </div>
      {folha && <FolhaContrato proposta={folha} onFechar={() => setFolha(null)} />}
    </div>
  );
}
