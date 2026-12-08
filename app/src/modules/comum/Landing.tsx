import { useRef, useState } from 'react';
import Logo from '../../components/Logo';
import Conta from '../multi/Conta';
import { FUNCOES, ORDEM_FUNCOES, type FuncaoId } from './funcoes';

const TALENTOS = [
  { n: '5.300', nome: 'Atores e atrizes', emoji: '🎭' },
  { n: '4.500', nome: 'Produtores', emoji: '🎬' },
  { n: '2.000', nome: 'Roteiristas', emoji: '✍️' },
  { n: '1.500', nome: 'Diretores', emoji: '📣' },
  { n: '200', nome: 'Apresentadores', emoji: '🎤' },
  { n: '100', nome: 'Jurados', emoji: '⚖️' },
];

const JORNADA = [
  { hora: '06:00', icone: '🏢', titulo: 'Funde sua emissora', texto: 'Escolha a cidade, o nome, a cor e envie seu logo. Aberta, a cabo ou as duas.' },
  { hora: '09:00', icone: '📡', titulo: 'Coloque o sinal no ar', texto: 'Dispute um número de canal, instale o transmissor ou feche com a operadora de cabo.' },
  { hora: '12:00', icone: '📝', titulo: 'Crie e compre programas', texto: 'Mais de 20 formatos. Escreva o roteiro, monte o elenco e o orçamento, ou licencie filmes e séries.' },
  { hora: '18:00', icone: '📅', titulo: 'Monte a grade', texto: 'Cada público assiste num horário. Acerte o programa certo na hora certa.' },
  { hora: '21:00', icone: '📈', titulo: 'Vença o horário nobre', texto: 'A audiência é disputada hora a hora. Patrocinadores pagam a quem entrega pontos.' },
  { hora: '00:00', icone: '🏆', titulo: 'Cresça e domine', texto: 'Prestígio, prêmios, novos canais, rede fechada e até streaming. Com amigos, ou contra eles.' },
];

/** Prévia ilustrativa da tela de cada função. */
const PREVIA: Record<FuncaoId, { titulo: string; linhas: [string, string][] }> = {
  rede: { titulo: 'Grade · Sexta', linhas: [['20:00', '🗞️ Jornal da Noite'], ['21:00', '💔 Destino de Verão'], ['22:00', '🚔 Distrito Zero'], ['23:00', '🎤 Papo Franco']] },
  produtora: { titulo: 'Nova produção', linhas: [['Formato', '🎬 Minissérie'], ['Roteiro', '✍️ 42 páginas'], ['Elenco', '🎭 6 atores'], ['Orçamento', '💰 R$ 2,4 mi']] },
  critico: { titulo: 'Sua crítica', linhas: [['Enredo', '★★★★☆'], ['Diálogos', '★★★☆☆'], ['Elenco', '★★★★★'], ['Nota final', '8,2']] },
  espectador: { titulo: 'Votação da semana', linhas: [['1º', '💔 Destino de Verão'], ['2º', '🚔 Distrito Zero'], ['3º', '📹 A Casa Total'], ['Fichas', '🎁 12']] },
  programadora: { titulo: 'Seus canais', linhas: [['CH 41', '🎞️ Cine+'], ['CH 42', '⚽ Arena Esportes'], ['CH 43', '🗞️ Notícias 24h'], ['CH 44', '🧸 Kids']] },
  operadora: { titulo: 'Pacotes', linhas: [['Básico', '40 canais'], ['Família', '80 canais'], ['Total', '150 canais'], ['Assinantes', '1,2 mi']] },
  streaming: { titulo: 'Catálogo', linhas: [['Originais', '18'], ['Licenciados', '240'], ['Assinantes', '850 mil'], ['Top 1', '🚀 Órbita Zero']] },
};

const rolar = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

/** Tela inicial para quem ainda não entrou. */
export default function Landing() {
  const contaRef = useRef<HTMLDivElement>(null);
  const irParaConta = () => contaRef.current?.scrollIntoView({ behavior: 'smooth' });
  const [ativa, setAtiva] = useState<FuncaoId>('rede');
  const f = FUNCOES[ativa];
  const previa = PREVIA[ativa];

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

      {/* ---------- Funções: seletor interativo ---------- */}
      <section className="papeis" id="funcoes">
        <div className="papeis__cab">
          <span className="rotulo-secao">01 · FUNÇÕES</span>
          <h2>Quem você quer ser no TVerso?</h2>
          <p>Toque numa função para ver como ela joga. Você pode trocar depois.</p>
        </div>
        <div className="papeis__corpo" style={{ '--cor-funcao': f.cor } as React.CSSProperties}>
          <div className="papeis__lista" role="tablist">
            {ORDEM_FUNCOES.map((id) => {
              const x = FUNCOES[id];
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={ativa === id}
                  className={`papel ${ativa === id ? 'ativo' : ''}`}
                  style={{ '--cor-papel': x.cor } as React.CSSProperties}
                  onClick={() => setAtiva(id)}
                >
                  <span className="papel__icone">{x.icone}</span>
                  <span className="papel__nome">{x.nome}</span>
                  {x.breve && <em className="papel__breve">em breve</em>}
                </button>
              );
            })}
          </div>
          <div className="papeis__detalhe" key={ativa}>
            <div className="papeis__info">
              <span className="papeis__icone">{f.icone}</span>
              <h3>{f.nome}</h3>
              <p>{f.resumo}</p>
              <div className="chips">
                {f.recursos.map((r) => <span key={r} className="chip">{r}</span>)}
              </div>
              <button className="botao botao--principal" onClick={irParaConta} disabled={f.breve}>
                {f.breve ? 'Disponível em breve' : `Jogar como ${f.nome}`}
              </button>
            </div>
            <div className="previa" aria-hidden>
              <div className="previa__barra"><i /><i /><i /><span>{previa.titulo}</span></div>
              {previa.linhas.map(([a, b]) => (
                <div key={a} className="previa__linha"><b>{a}</b><span>{b}</span></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Talentos: ingressos ---------- */}
      <section className="ingressos">
        <div className="papeis__cab">
          <span className="rotulo-secao">02 · ELENCO</span>
          <h2>Um universo inteiro de talentos</h2>
          <p>Todos fictícios, com fama, cachê e reputação. Chegam na fase de Talentos.</p>
        </div>
        <div className="ingressos__lista">
          {TALENTOS.map((t, i) => (
            <div key={t.nome} className="ingresso" style={{ '--giro': `${(i % 2 ? 1 : -1) * 1.5}deg` } as React.CSSProperties}>
              <span className="ingresso__emoji">{t.emoji}</span>
              <div className="ingresso__corpo">
                <strong>+{t.n}</strong>
                <small>{t.nome}</small>
              </div>
              <span className="ingresso__numero">Nº {String(i + 1).padStart(3, '0')}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Recursos: jornada ---------- */}
      <section className="jornada" id="recursos">
        <div className="papeis__cab">
          <span className="rotulo-secao">03 · JORNADA</span>
          <h2>Do zero ao horário nobre</h2>
          <p>Um dia na vida de quem comanda uma emissora.</p>
        </div>
        <ol className="jornada__linha">
          {JORNADA.map((j) => (
            <li key={j.titulo} className="etapa">
              <span className="etapa__hora">{j.hora}</span>
              <span className="etapa__ponto">{j.icone}</span>
              <div className="etapa__cartao">
                <strong>{j.titulo}</strong>
                <p>{j.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="secao-landing" id="modos">
        <span className="rotulo-secao">04 · MODOS</span>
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
