import { Link } from 'react-router-dom';
import { useAuth } from '../../services/auth';
import { useJogo } from '../../jogo/JogoContext';
import { indicacoesDoJogador, nomeDoMes, trofeusDoJogador } from '../../jogo/premios';
import { jogadorDe, NOME_TIPO } from '../../jogo/motor';
import { dinheiro } from '../../jogo/dados';
import LogoEmissora from '../../components/LogoEmissora';
import { FUNCOES } from './funcoes';

/** Perfil do jogador: conta, emissora/produtora e a estante de troféus do Tapete Vermelho. */
export default function Perfil() {
  const { perfil } = useAuth();
  const { estado } = useJogo();
  const trofeus = trofeusDoJogador(estado);
  const eu = estado?.canais.some((c) => c.jogador) ? jogadorDe(estado) : null;
  const funcao = perfil?.funcao ? FUNCOES[perfil.funcao] : null;
  const porCategoria = trofeus.reduce<Record<string, number>>((m, t) => { m[t.cat.nome] = (m[t.cat.nome] || 0) + 1; return m; }, {});

  return (
    <div className="perfil">
      <div className="perfil__cartao">
        <span className="perfil__avatar">{(perfil?.usuario || '?').slice(0, 2).toUpperCase()}</span>
        <div>
          <strong>@{perfil?.usuario}</strong>
          <small>{funcao ? `${funcao.icone} ${funcao.nome}` : ''}</small>
        </div>
        <span className="perfil__trofeus">🏆 {trofeus.length}</span>
      </div>

      {eu && estado && (
        <section className="bloco">
          <h3 className="secao-titulo">📡 Sua emissora</h3>
          <div className="central__marca">
            <LogoEmissora canal={eu} tamanho={44} />
            <div><strong>{eu.nome}</strong><small>{NOME_TIPO[eu.tipo]}{eu.numero ? ` · canal ${eu.numero}` : ''} · prestígio {Math.round(eu.prestigio)} · {dinheiro(eu.caixa)}</small></div>
          </div>
        </section>
      )}
      {estado?.produtora && (
        <section className="bloco">
          <h3 className="secao-titulo">🎬 Sua produtora</h3>
          <p><strong>{estado.produtora.nome}</strong> · {(estado.producoes || []).length} produções · {(estado.producoes || []).filter((p) => p.status === 'vendida').length} vendidas</p>
        </section>
      )}

      <section className="bloco">
        <h3 className="secao-titulo">🏅 Troféus do Tapete Vermelho</h3>
        <p className="dica">{trofeus.length} troféus e {indicacoesDoJogador(estado)} indicações. <Link className="link" to="/painel/tapete-vermelho">Ver as cerimônias →</Link></p>
        {Object.keys(porCategoria).length > 0 && (
          <div className="chips">{Object.entries(porCategoria).map(([k, n]) => <span key={k} className="chip">🏆 {k} ×{n}</span>)}</div>
        )}
        <div className="estante">
          {trofeus.map(({ cer, cat }) => (
            <div key={cer.mes + cat.id} className="estante__item">
              <span className="trofeu">🏆</span>
              <strong>{cat.nome}</strong>
              <small>{cat.vencedor.nome}</small>
              <small>{nomeDoMes(cer.mes)}</small>
            </div>
          ))}
        </div>
      </section>
      <p className="dica">Trocar de função: menu lateral → 🔁 Trocar função. Cada modo (single e multiplayer) tem a sua própria estante.</p>
    </div>
  );
}
