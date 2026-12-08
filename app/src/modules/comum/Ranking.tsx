import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { NOME_TIPO } from '../../jogo/motor';
import LogoEmissora from '../../components/LogoEmissora';

export default function Ranking() {
  const { estado } = useJogo();
  if (!estado) return <div className="vazio">Funde uma emissora (função CEO da Rede) para ver o ranking.</div>;

  const linhas = estado.canais
    .map((c) => ({ c, media: c.horasMedidas ? c.somaPontos / c.horasMedidas : 0 }))
    .sort((a, b) => b.media - a.media);

  return (
    <div className="ranking">
      <p className="dica">Média de audiência da semana em andamento.</p>
      {linhas.map(({ c, media }, i) => (
        <div key={c.id} className={`ranking__linha ${c.jogador ? 'eu' : ''}`}>
          <span className="ranking__pos">{i + 1}º</span>
          <LogoEmissora canal={c} tamanho={34} />
          <span className="ranking__nome">
            <strong>{c.nome}{c.jogador && ' (você)'}</strong>
            <small>{NOME_TIPO[c.tipo]}{c.numero ? ` · canal ${c.numero}` : ''}{!c.noAr && ' · fora do ar'} · prestígio {Math.round(c.prestigio)}{c.jogador && ` · caixa ${dinheiro(c.caixa)}`}</small>
          </span>
          <span className="tv__pts">{media.toFixed(1)}<small>pts</small></span>
        </div>
      ))}
    </div>
  );
}
