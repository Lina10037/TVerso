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

// No celular, textos de ajuda longos ficam recolhidos: um toque abre e fecha.
document.addEventListener('click', (ev) => {
  const dica = (ev.target as HTMLElement | null)?.closest?.('.dica');
  if (dica && window.matchMedia?.('(max-width: 760px)').matches && !(ev.target as HTMLElement).closest('button, a, input, select')) dica.classList.toggle('dica--aberta');
});

// O áudio só pode começar depois de um toque do jogador.
document.addEventListener('pointerdown', destravar);

// Aviso de versão nova: compara o arquivo do jogo publicado com o que está aberto.
if (import.meta.env.PROD) {
  const atual = () => [...document.scripts].map((x) => x.src).find((x) => /assets\/index-/.test(x))?.split('/').pop();
  let avisado = false;
  const checar = async () => {
    if (avisado || document.visibilityState === 'hidden') return;
    try {
      const html = await (await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, { cache: 'no-store' })).text();
      const novo = html.match(/assets\/(index-[^"']+\.js)/)?.[1];
      if (novo && atual() && novo !== atual()) {
        avisado = true;
        const b = document.createElement('button');
        b.className = 'aviso-versao';
        b.textContent = '✨ Versão nova do TVerso! Toque para atualizar';
        b.onclick = () => location.reload();
        document.body.appendChild(b);
      }
    } catch { /* sem internet */ }
  };
  window.setInterval(checar, 3 * 60_000);
  document.addEventListener('visibilitychange', checar);
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
