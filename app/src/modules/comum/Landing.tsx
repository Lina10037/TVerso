import { useRef } from 'react';
import Logo from '../../components/Logo';
import Conta from '../multi/Conta';
import { FUNCOES, ORDEM_FUNCOES } from './funcoes';

const TALENTOS = [
  { n: '+5.300', nome: 'Atores e atrizes' },
  { n: '+4.500', nome: 'Produtores' },
  { n: '+1.500', nome: 'Diretores' },
  { n: '+2.000', nome: 'Roteiristas' },
  { n: '+200', nome: 'Apresentadores' },
  { n: '+100', nome: 'Jurados' },
];

const RECURSOS = [
  { icone: '🎬', cor: 'roxo', titulo: 'Mais de 20 formatos', texto: 'Novelas, séries policiais, sitcoms, realities, telejornais, desenhos, documentários e muito mais.' },
  { icone: '📝', cor: 'rosa', titulo: 'Crie do zero', texto: 'Escreva o roteiro (ou contrate um roteirista com IA), defina o orçamento, escale o elenco e produza o piloto.' },
  { icone: '📡', cor: 'azul', titulo: 'Sua emissora no ar', texto: 'Concessão de canal, transmissor, operadora de cabo e grade hora a hora. Aberta, a cabo ou as duas.' },
  { icone: '🎭', cor: 'ciano', titulo: 'Elenco com reputação', texto: 'Filtros para achar o talento ideal. Estrelas recusam propostas de emissoras sem prestígio.' },
  { icone: '🏆', cor: 'verde', titulo: 'Competição de verdade', texto: 'Audiência disputada por público e horário, ranking, prêmios e rivalidade com outros jogadores.' },
  { icone: '💰', cor: 'ouro', titulo: 'Gestão financeira', texto: 'Comerciais, patrocínios, assinaturas, licenças, royalties e empréstimos bancários.' },
  { icone: '📱', cor: 'rosa2', titulo: 'Celular do jogo', texto: 'Chat privado com amigos, rede social, notícias e banco num celular dentro do jogo.' },
];

const rolar = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

/** Tela inicial para quem ainda não entrou. */
export default function Landing() {
  const contaRef = useRef<HTMLDivElement>(null);
  const irParaConta = () => contaRef.current?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="landing">
      <nav className="landing__nav">
        <Logo />
        <div className="landing__links">
          <a href="#funcoes" onClick={(e) => { e.preventDefault(); rolar('funcoes'); }}>Funções</a>
          <a href="#recursos" onClick={(e) => { e.preventDefault(); rolar('recursos'); }}>Recursos</a>
          <a href="#modos" onClick={(e) => { e.preventDefault(); rolar('modos'); }}>Modos</a>
          <button className="botao botao--principal" onClick={irParaConta}>Entrar / Criar conta</button>
        </div>
      </nav>

      <header className="hero">
        <div className="hero__luz" />
        <div className="hero__texto">
          <span className="hero__selo">VOCÊ ESTÁ NO COMANDO</span>
          <h1>A indústria da TV<br />na palma da <em>sua mão</em>.</h1>
          <p>
            Funde sua emissora, monte a grade, produza séries com roteiro, escreva críticas ou vote nos seus programas
            favoritos. Jogue sozinho contra a máquina ou num mundo online com outros jogadores e amigos.
          </p>
          <div className="hero__acoes">
            <button className="botao botao--principal botao--grande" onClick={irParaConta}>Começar agora · é grátis</button>
            <button className="botao botao--fantasma" onClick={() => rolar('funcoes')}>Conhecer as funções ↓</button>
          </div>
        </div>
        <div className="hero__tv" aria-hidden>
          <div className="hero__antenas"><span /><span /></div>
          <div className="hero__tela">
            {['💔', '⚽', '🗞️', '🚀', '😂', '🎤', '👻', '🧸', '🎬'].map((e, i) => <span key={i}>{e}</span>)}
            <b>TVerso</b>
          </div>
          <div className="hero__rack" />
        </div>
      </header>

      <section className="secao-landing secao-landing--clara" id="funcoes">
        <h2>Conheça as funções</h2>
        <p className="secao-landing__sub">Cada função joga de um jeito. Comece por uma e mude quando quiser.</p>
        <div className="cartoes-funcao">
          {ORDEM_FUNCOES.map((id) => {
            const f = FUNCOES[id];
            return (
              <article key={id} className={`cartao-funcao2 ${f.breve ? 'breve' : ''}`} style={{ '--cor-funcao': f.cor } as React.CSSProperties}>
                <span className="cartao-funcao2__selo">{f.breve ? 'EM BREVE' : 'GRÁTIS'}</span>
                <div className="cartao-funcao2__icone">{f.icone}</div>
                <h3>{f.nome}</h3>
                <hr />
                <p>{f.resumo}</p>
                <ul>
                  {f.recursos.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="faixa-talentos">
        <p className="faixa-talentos__titulo">Banco de talentos fictícios <small>(chegando na fase de Talentos)</small></p>
        <div className="faixa-talentos__numeros">
          {TALENTOS.map((t) => (
            <div key={t.nome}>
              <strong>{t.n}</strong>
              <hr />
              <span>{t.nome}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="secao-recursos" id="recursos">
        <div className="mosaico">
          <div className="mosaico__titulo">
            <h2>Recursos</h2>
            <p>Tudo o que existe nos bastidores de uma emissora de verdade.</p>
          </div>
          {RECURSOS.map((r) => (
            <div key={r.titulo} className={`mosaico__item mosaico__item--${r.cor}`}>
              <span>{r.icone}</span>
              <strong>{r.titulo}</strong>
              <p>{r.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="secao-landing" id="modos">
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

      <section className="secao-landing secao-conta" ref={contaRef}>
        <h2>Entre no TVerso</h2>
        <p className="secao-landing__sub">Crie sua conta com usuário e senha. Leva 10 segundos.</p>
        <Conta />
      </section>

      <footer className="landing__rodape">
        <Logo />
        <span>Jogo de simulação da indústria da televisão</span>
      </footer>
    </div>
  );
}
