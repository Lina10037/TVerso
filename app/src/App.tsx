import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import Landing from './modules/comum/Landing';
import EscolherFuncao from './modules/comum/EscolherFuncao';
import EscolherModo from './modules/comum/EscolherModo';
import Multi from './modules/multi/Multi';
import Painel from './components/Painel';
import Celular from './components/celular/Celular';
import Inicio from './modules/comum/Inicio';
import Secao from './modules/comum/Secao';
import Logo from './components/Logo';
import { useAuth } from './services/auth';
import { lerSessao, salvarSessao, type Sessao } from './services/sessao';

export type Modo = 'single' | 'multi';

export default function App() {
  const { perfil, carregando, sair } = useAuth();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<Omit<Sessao, 'nome'>>({ funcao: null });

  useEffect(() => {
    if (perfil) setPrefs(lerSessao(perfil.id));
  }, [perfil]);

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

  const sessao: Sessao = { nome: perfil.usuario, ...prefs };
  const atualizar = (nova: Omit<Sessao, 'nome'>) => {
    salvarSessao(perfil.id, nova);
    setPrefs(nova);
  };
  const trocarModo = (modo: Modo) => {
    atualizar({ ...prefs, modo });
    navigate(modo === 'multi' ? '/multi' : prefs.funcao ? '/painel' : '/funcao');
  };

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={<Navigate to={prefs.modo === 'multi' ? '/multi' : prefs.modo === 'single' && prefs.funcao ? '/painel' : '/modo'} replace />}
        />
        <Route path="/modo" element={<EscolherModo usuario={perfil.usuario} onEscolher={trocarModo} />} />
        <Route path="/multi" element={<Multi onTrocarModo={() => trocarModo('single')} />} />
        <Route
          path="/funcao"
          element={<EscolherFuncao atual={prefs.funcao} onEscolher={(funcao) => atualizar({ ...prefs, modo: 'single', funcao })} />}
        />
        <Route
          path="/painel"
          element={prefs.funcao ? <Painel sessao={sessao} onSair={sair} onTrocarModo={() => trocarModo('multi')} /> : <Navigate to="/funcao" replace />}
        >
          <Route index element={<Inicio />} />
          <Route path=":secao" element={<Secao />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Celular modo={prefs.modo === 'multi' ? 'multi' : 'single'} />
    </>
  );
}
