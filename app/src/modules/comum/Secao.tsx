import type { ComponentType } from 'react';
import { Navigate, useOutletContext, useParams } from 'react-router-dom';
import { FUNCOES, MENU_COMUM, type FuncaoId } from './funcoes';
import type { Sessao } from '../../services/sessao';
import Grade from '../rede/Grade';
import Mercado from '../rede/Mercado';
import Publicidade from '../rede/Publicidade';
import Audiencia from '../rede/Audiencia';
import Financas from '../rede/Financas';
import Estudio from '../rede/Estudio';
import Talentos from '../rede/Talentos';
import Redacao from '../rede/Redacao';
import Pilotos from '../rede/Pilotos';
import Contratos from '../rede/Contratos';
import Laboratorio from '../rede/Laboratorio';
import Ranking from './Ranking';
import TapeteVermelho from './TapeteVermelho';
import Perfil from './Perfil';
import AreaProdutora, { type SecaoProdutora } from '../produtora/AreaProdutora';
import { FonteProvider } from '../produtora/fonte';
import { useNavigate } from 'react-router-dom';

/** Seções que já funcionam, por função. */
const PRONTAS: Partial<Record<FuncaoId, Record<string, ComponentType>>> = {
  produtora: { contratos: Contratos },
  rede: { grade: Grade, mercado: Mercado, publicidade: Publicidade, audiencia: Audiencia, financas: Financas, estudio: Estudio, talentos: Talentos, redacao: Redacao, laboratorio: Laboratorio, pilotos: Pilotos, contratos: Contratos },
};
const COMUNS: Record<string, ComponentType> = { ranking: Ranking, 'tapete-vermelho': TapeteVermelho, perfil: Perfil };
const SECOES_PRODUTORA: SecaoProdutora[] = ['nova', 'producoes', 'roteirista', 'elenco', 'pitches', 'negociacoes', 'financas'];

export default function Secao() {
  const { secao } = useParams();
  const { sessao } = useOutletContext<{ sessao: Sessao }>();
  const funcao = sessao.funcao!;
  const navigate = useNavigate();
  const item = [...FUNCOES[funcao].menu, ...MENU_COMUM].find((i) => i.slug === secao);

  if (!item || !secao) return <Navigate to="/painel" replace />;

  if (funcao === 'produtora' && SECOES_PRODUTORA.includes(secao as SecaoProdutora)) {
    return <FonteProvider modo="single"><AreaProdutora key={secao} secao={secao as SecaoProdutora} onIr={(s) => navigate(`/painel/${s}`)} /></FonteProvider>;
  }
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
