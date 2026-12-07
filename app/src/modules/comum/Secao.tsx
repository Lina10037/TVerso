import type { ComponentType } from 'react';
import { Navigate, useOutletContext, useParams } from 'react-router-dom';
import { FUNCOES, MENU_COMUM, type FuncaoId } from './funcoes';
import type { Sessao } from '../../services/sessao';
import Grade from '../rede/Grade';
import Mercado from '../rede/Mercado';
import Publicidade from '../rede/Publicidade';
import Audiencia from '../rede/Audiencia';
import Financas from '../rede/Financas';
import Ranking from './Ranking';

/** Seções que já funcionam, por função. */
const PRONTAS: Partial<Record<FuncaoId, Record<string, ComponentType>>> = {
  rede: { grade: Grade, mercado: Mercado, publicidade: Publicidade, audiencia: Audiencia, financas: Financas },
};
const COMUNS: Record<string, ComponentType> = { ranking: Ranking };

export default function Secao() {
  const { secao } = useParams();
  const { sessao } = useOutletContext<{ sessao: Sessao }>();
  const funcao = sessao.funcao!;
  const item = [...FUNCOES[funcao].menu, ...MENU_COMUM].find((i) => i.slug === secao);

  if (!item || !secao) return <Navigate to="/painel" replace />;

  const Pagina = PRONTAS[funcao]?.[secao] || COMUNS[secao];
  if (Pagina) return <Pagina />;

  return (
    <div className="em-breve">
      <span className="em-breve__icone">{item.icone}</span>
      <h2>{item.nome}</h2>
      <p>{item.descricao}</p>
      <span className="selo">Em construção · Fase {item.fase}</span>
    </div>
  );
}
