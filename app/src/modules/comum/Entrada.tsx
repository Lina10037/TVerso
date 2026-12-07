import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo';

export default function Entrada({ onEntrar }: { onEntrar: (nome: string) => void }) {
  const [nome, setNome] = useState('');
  const navigate = useNavigate();

  const entrar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    onEntrar(nome.trim());
    navigate('/funcao');
  };

  return (
    <div className="entrada">
      <div className="entrada__luz" />
      <div className="entrada__caixa">
        <span className="ao-vivo">● NO AR</span>
        <Logo grande />
        <p className="entrada__slogan">O universo da televisão é seu.</p>
        <p className="entrada__texto">
          Comande uma emissora, produza séries, escreva críticas ou vote nos seus programas favoritos — num mundo
          compartilhado com outros jogadores.
        </p>

        <form className="entrada__form" onSubmit={entrar}>
          <label htmlFor="nome">Como você quer ser chamado?</label>
          <input
            id="nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome no TVerso"
            maxLength={30}
            autoComplete="nickname"
          />
          <button className="botao botao--principal" type="submit" disabled={!nome.trim()}>
            Entrar no TVerso
          </button>
        </form>
        <small className="entrada__aviso">Versão de testes · o login com conta chega na Fase 2.</small>
      </div>
    </div>
  );
}
