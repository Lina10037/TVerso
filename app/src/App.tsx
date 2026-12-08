import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Entrada from './modules/comum/Entrada';
import EscolherFuncao from './modules/comum/EscolherFuncao';
import EscolherModo from './modules/comum/EscolherModo';
import Multi from './modules/multi/Multi';
import Painel from './components/Painel';
import Inicio from './modules/comum/Inicio';
import Secao from './modules/comum/Secao';
import { lerSessao, salvarSessao, sair, type Sessao } from './services/sessao';

export default function App() {
  const [sessao, setSessao] = useState<Sessao | null>(() => lerSessao());

  const atualizar = (nova: Sessao | null) => {
    if (nova) salvarSessao(nova);
    else sair();
    setSessao(nova);
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          sessao?.modo === 'multi' ? <Navigate to="/multi" replace /> : sessao?.funcao ? <Navigate to="/painel" replace /> : <Entrada onEntrar={(nome) => atualizar({ nome, funcao: null })} />
        }
      />
      <Route
        path="/modo"
        element={sessao ? <EscolherModo onEscolher={(modo) => atualizar({ ...sessao, modo })} /> : <Navigate to="/" replace />}
      />
      <Route path="/multi" element={<Multi apelido={sessao?.nome} />} />
      <Route
        path="/funcao"
        element={
          sessao ? (
            <EscolherFuncao atual={sessao.funcao} onEscolher={(funcao) => atualizar({ ...sessao, funcao })} />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route
        path="/painel"
        element={
          sessao?.funcao ? <Painel sessao={sessao} onSair={() => atualizar(null)} /> : <Navigate to="/" replace />
        }
      >
        <Route index element={<Inicio />} />
        <Route path=":secao" element={<Secao />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
