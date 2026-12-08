import { useRef } from 'react';
import Logo from '../../components/Logo';
import Conta from '../multi/Conta';
import { FUNCOES, ORDEM_FUNCOES } from './funcoes';

const RECURSOS = [
  { icone: '📡', titulo: 'TV aberta, a cabo ou dupla', texto: 'Compre a concessão do canal, instale o transmissor ou feche com a operadora e coloque sua emissora no ar.' },
  { icone: '📅', titulo: 'Grade hora a hora', texto: 'Monte a programação da semana. Cada público assiste num horário, e o horário nobre vale ouro.' },
  { icone: '📈', titulo: 'Audiência real', texto: 'Infantil, jovem, adulto e sênior: a audiência é disputada minuto a minuto com as outras emissoras.' },
  { icone: '🎬', titulo: 'Produções com roteiro', texto: 'Escreva o roteiro ou contrate um roteirista com IA. Os críticos avaliam o texto, não o vídeo.' },
  { icone: '🤝', titulo: 'Contratos e licenças', texto: 'Patrocinadores, licenciamento por período e território, royalties e empréstimos bancários.' },
  { icone: '📱', titulo: 'Celular do jogo', texto: 'Chat privado com amigos, rede social, notícias e banco, tudo num celular dentro do jogo.' },
];

/** Tela inicial para quem ainda não entrou. */
export default function Landing() {
  const contaRef = useRef<HTMLDivElement>(null);
  const irParaConta = () => contaRef.current?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="landing">
      <nav className="landing__nav">
        <Logo />
        <div className="landing__links">
          <a href="#funcoes" onClick={(e) => { e.preventDefault(); document.getElementById('funcoes')?.scrollIntoView({ behavior: 'smooth' }); }}>Funções</a>
          <a href="#recursos" onClick={(e) => { e.preventDefault(); document.getElementById('recursos')?.scrollIntoView({ behavior: 'smooth' }); }}>Recursos</a>
          <button className="botao botao--principal" onClick={irParaConta}>Entrar</button>
        </div>
      </nav>

      <header className="hero">
        <div className="hero__luz" />
        <div className="hero__texto">
          <span className="ao-vivo">● NO AR AGORA</span>
          <h1>O universo da televisão é <em>seu</em>.</h1>
          <p>
            Funde sua emissora, monte a grade, produza séries com roteiro, escreva críticas ou vote nos seus programas favoritos.
            Jogue sozinho contra a máquina ou num mundo online com outros jogadores e amigos.
          </p>
          <div className="hero__acoes">
            <button className="botao botao--principal botao--grande" onClick={irParaConta}>Criar conta grátis</button>
            <button className="botao botao--fantasma" onClick={irParaConta}>Já tenho conta</button>
          </div>
        </div>
        <div className="hero__tv" aria-hidden>
          <div className="hero__antenas"><span /><span /></div>
          <div className="hero__tela">
            {['💔', '⚽', '🗞️', '🚀', '😂', '🎤', '👻', '🧸', '🎬'].map((e, i) => <span key={i}>{e}</span>)}
            <b>TVerso</b>
          </div>
          <div className="hero__pe" />
        </div>
      </header>

      <section className="secao-landing" id="funcoes">
        <h2>Escolha como jogar</h2>
        <p className="secao-landing__sub">Cada função tem regras e objetivos próprios. Você pode trocar de função depois.</p>
        <div className="landing__funcoes">
          {ORDEM_FUNCOES.map((id) => {
            const f = FUNCOES[id];
            return (
              <div key={id} className="landing__funcao" style={{ '--cor-funcao': f.cor } as React.CSSProperties}>
                <span>{f.icone}</span>
                <strong>{f.nome} {f.breve && <em className="selo-mini">em breve</em>}</strong>
                <small>{f.resumo}</small>
              </div>
            );
          })}
        </div>
      </section>

      <section className="secao-landing secao-landing--escura" id="recursos">
        <h2>Recursos</h2>
        <div className="landing__recursos">
          {RECURSOS.map((r) => (
            <div key={r.titulo} className="landing__recurso">
              <span>{r.icone}</span>
              <strong>{r.titulo}</strong>
              <p>{r.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="secao-landing">
        <h2>Dois modos, uma conta</h2>
        <div className="landing__modos">
          <div className="landing__modo">
            <span>🕹️</span>
            <strong>Single player</strong>
            <p>Você contra emissoras da máquina. Bom para aprender e testar estratégias.</p>
          </div>
          <div className="landing__modo">
            <span>🌍</span>
            <strong>Multiplayer</strong>
            <p>Mundo global sem máquina: só pessoas, disputando audiência por região.</p>
          </div>
        </div>
        <p className="secao-landing__sub">Cada modo tem a sua emissora e o seu dinheiro. Seus amigos, o chat e o perfil valem nos dois.</p>
      </section>

      <section className="secao-landing" ref={contaRef}>
        <h2>Entre no TVerso</h2>
        <Conta />
      </section>

      <footer className="landing__rodape">TVerso · jogo de simulação da indústria da televisão</footer>
    </div>
  );
}
