import { Link, useOutletContext } from 'react-router-dom';
import { FUNCOES } from './funcoes';
import type { Sessao } from '../../services/sessao';
import Central from '../rede/Central';
import AreaProdutora from '../produtora/AreaProdutora';
import { FonteProvider } from '../produtora/fonte';
import { useNavigate } from 'react-router-dom';
import AreaRede from '../operadora/AreaRede';

export default function Inicio() {
  const { sessao } = useOutletContext<{ sessao: Sessao }>();
  const navigate = useNavigate();
  if (sessao.funcao === 'rede') return <Central />;
  if (sessao.funcao === 'produtora') return <FonteProvider modo="single"><AreaProdutora secao="inicio" onIr={(s) => navigate(`/painel/${s}`)} /></FonteProvider>;
  if (sessao.funcao === 'operadora') return <AreaRede tipo="cabo" />;
  if (sessao.funcao === 'streaming') return <AreaRede tipo="streaming" />;
  const funcao = FUNCOES[sessao.funcao!];

  return (
    <div className="inicio">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">{funcao.titulo}</small>
          <h2>Bem-vindo, {sessao.nome}!</h2>
          <p>{funcao.resumo}</p>
        </div>
        <span className="destaque__icone">{funcao.icone}</span>
      </section>

      <section className="indicadores">
        {funcao.indicadores.map((i) => (
          <div key={i.nome} className="indicador">
            <small>{i.nome}</small>
            <strong>{i.valor}</strong>
          </div>
        ))}
      </section>

      <h3 className="secao-titulo">Atalhos</h3>
      <section className="atalhos">
        {funcao.menu.map((item) => (
          <Link key={item.slug} to={`/painel/${item.slug}`} className="atalho">
            <span className="atalho__icone">{item.icone}</span>
            <div>
              <strong>{item.nome}</strong>
              <small>{item.descricao}</small>
            </div>
          </Link>
        ))}
      </section>

      <div className="duas-colunas">
        <section className="bloco">
          <h3 className="secao-titulo">📈 Ranking de audiência</h3>
          <div className="vazio">Nenhum programa no ar ainda. A audiência começa a ser medida na Fase 9.</div>
        </section>
        <section className="bloco">
          <h3 className="secao-titulo">📰 Manchetes</h3>
          <div className="vazio">O portal de notícias abre na Fase 10.</div>
        </section>
      </div>
    </div>
  );
}
