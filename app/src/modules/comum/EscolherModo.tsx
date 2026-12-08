import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo';

interface Props {
  onEscolher: (modo: 'single' | 'multi') => void;
}

export default function EscolherModo({ onEscolher }: Props) {
  const navigate = useNavigate();
  const escolher = (modo: 'single' | 'multi') => {
    onEscolher(modo);
    navigate(modo === 'multi' ? '/multi' : '/funcao');
  };

  return (
    <div className="escolha">
      <header className="escolha__topo">
        <Logo />
        <h1>Modo de jogo</h1>
        <p>Jogue sozinho contra a máquina ou no mundo global com outros jogadores.</p>
      </header>

      <div className="escolha__grade modos">
        <button className="funcao" style={{ '--cor-funcao': '#3ddc97' } as React.CSSProperties} onClick={() => escolher('single')}>
          <span className="funcao__icone">🕹️</span>
          <h2>Single player</h2>
          <p>Você contra emissoras controladas pela máquina na sua região.</p>
          <ul>
            <li>Sem conta: o jogo fica salvo neste aparelho</li>
            <li>Rivais da máquina sempre no ar</li>
            <li>Ótimo para aprender e testar estratégias</li>
          </ul>
          <span className="funcao__acao">Jogar single player →</span>
        </button>

        <button className="funcao" style={{ '--cor-funcao': '#7c8cff' } as React.CSSProperties} onClick={() => escolher('multi')}>
          <span className="funcao__icone">🌍</span>
          <h2>Multiplayer <em className="selo-mini">beta</em></h2>
          <p>Mundo global e compartilhado, sem máquina: só pessoas. Jogue com o mundo inteiro e com seus amigos.</p>
          <ul>
            <li>Conta com login e senha</li>
            <li>Nome do canal e logo próprios</li>
            <li>Canais abertos por região, cabo e streaming globais</li>
            <li>Beta: conta, emissora e implantação já são online; grade e audiência na próxima fase</li>
          </ul>
          <span className="funcao__acao">Entrar no mundo online →</span>
        </button>
      </div>
    </div>
  );
}
