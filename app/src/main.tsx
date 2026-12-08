import ProtecaoErro from './components/ProtecaoErro';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { JogoProvider } from './jogo/JogoContext';
import { AuthProvider } from './services/auth';
import { destravar } from './jogo/som';
import './styles/tema.css';
import './styles/jogo.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <JogoProvider>
          <ProtecaoErro nome="jogo">
            <App />
          </ProtecaoErro>
        </JogoProvider>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);

// O áudio só pode começar depois de um toque do jogador.
document.addEventListener('pointerdown', destravar);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
