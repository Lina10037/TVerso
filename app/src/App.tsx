import ProtecaoErro from './components/ProtecaoErro';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import Landing from './modules/comum/Landing';
import EscolherFuncao from './modules/comum/EscolherFuncao';
import TrocarFuncao from './modules/comum/TrocarFuncao';
import EscolherModo from './modules/comum/EscolherModo';
import Multi from './modules/multi/Multi';
import Painel from './components/Painel';
import Celular from './components/celular/Celular';
import Inicio from './modules/comum/Inicio';
import Secao from './modules/comum/Secao';
import Logo from './components/Logo';
import { useAuth } from './services/auth';
import type { Sessao } from './services/sessao';

export type Modo = 'single' | 'multi';

export default function App() {
  const { perfil, carregando, sair, salvarPrefs } = useAuth();
  const navigate = useNavigate();

  // Só decide a tela depois de carregar a conta e as preferências (evita voltar para a escolha de função)
  if (carregando) {
    return (
      <div className="carregando">
        <Logo grande />
        <span className="ao-vivo">● SINTONIZANDO…</span>
      </div>
    );
  }

  // Sem login: tela inicial com cadastro/entrada (vale para os dois modos)
  if (!perfil) return <Landing />;

  const prefs = { modo: perfil.modo, funcao: perfil.funcao };
  const sessao: Sessao = { nome: perfil.usuario, ...prefs };
  const trocarModo = (modo: Modo) => {
    salvarPrefs({ ...prefs, modo });
    navigate(modo === 'multi' ? '/multi' : prefs.funcao ? '/painel' : '/funcao');
  };
  const inicio = prefs.modo === 'multi' ? '/multi' : prefs.modo === 'single' ? (prefs.funcao ? '/painel' : '/funcao') : '/modo';

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to={inicio} replace />} />
        <Route path="/modo" element={<EscolherModo usuario={perfil.usuario} onEscolher={trocarModo} />} />
        <Route path="/multi" element={<Multi onTrocarModo={() => trocarModo('single')} />} />
        {/* Escolha de função: só na primeira vez. Depois, a troca é feita em /trocar-funcao. */}
        <Route
          path="/funcao"
          element={prefs.funcao ? <Navigate to="/painel" replace /> : <EscolherFuncao atual={null} onEscolher={(funcao) => salvarPrefs({ modo: 'single', funcao })} />}
        />
        <Route path="/trocar-funcao" element={<TrocarFuncao atual={prefs.funcao} onTrocar={(funcao) => salvarPrefs({ ...prefs, funcao })} />} />
        <Route
          path="/painel"
          element={prefs.funcao ? <Painel sessao={sessao} onSair={sair} onTrocarModo={() => trocarModo('multi')} /> : <Navigate to="/funcao" replace />}
        >
          <Route index element={<Inicio />} />
          <Route path=":secao" element={<Secao />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ProtecaoErro nome="celular" compacto><Celular modo={prefs.modo === 'multi' ? 'multi' : 'single'} /></ProtecaoErro>
    </>
  );
}
