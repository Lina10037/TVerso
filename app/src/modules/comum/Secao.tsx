import { Navigate, useOutletContext, useParams } from 'react-router-dom';
import { FUNCOES, MENU_COMUM } from './funcoes';
import type { Sessao } from '../../services/sessao';

// Página genérica para as seções que ainda serão construídas.
export default function Secao() {
  const { secao } = useParams();
  const { sessao } = useOutletContext<{ sessao: Sessao }>();
  const item = [...FUNCOES[sessao.funcao!].menu, ...MENU_COMUM].find((i) => i.slug === secao);

  if (!item) return <Navigate to="/painel" replace />;

  return (
    <div className="em-breve">
      <span className="em-breve__icone">{item.icone}</span>
      <h2>{item.nome}</h2>
      <p>{item.descricao}</p>
      <span className="selo">Em construção · Fase {item.fase}</span>
    </div>
  );
}
