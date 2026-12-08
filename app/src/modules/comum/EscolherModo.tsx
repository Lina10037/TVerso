import Logo from '../../components/Logo';
import { useAuth } from '../../services/auth';

interface Props {
  usuario: string;
  onEscolher: (modo: 'single' | 'multi') => void;
}

export default function EscolherModo({ usuario, onEscolher }: Props) {
  const { sair } = useAuth();
  return (
    <div className="escolha">
      <header className="escolha__topo">
        <Logo />
        <h1>Olá, @{usuario}!</h1>
        <p>Escolha o modo de jogo. Você pode trocar a qualquer momento pelo botão no topo do jogo.</p>
      </header>

      <div className="escolha__grade modos">
        <button className="funcao" style={{ '--cor-funcao': '#3ddc97' } as React.CSSProperties} onClick={() => onEscolher('single')}>
          <span className="funcao__icone">🕹️</span>
          <h2>Single player</h2>
          <p>Você contra emissoras controladas pela máquina na sua região.</p>
          <ul>
            <li>Emissora e dinheiro próprios deste modo</li>
            <li>Rivais e rede social com robôs</li>
            <li>Ótimo para aprender e testar estratégias</li>
          </ul>
          <span className="funcao__acao">Jogar single player →</span>
        </button>

        <button className="funcao" style={{ '--cor-funcao': '#7c8cff' } as React.CSSProperties} onClick={() => onEscolher('multi')}>
          <span className="funcao__icone">🌍</span>
          <h2>Multiplayer <em className="selo-mini">beta</em></h2>
          <p>Mundo global e compartilhado, sem máquina: só pessoas. Jogue com o mundo inteiro e com seus amigos.</p>
          <ul>
            <li>Emissora e dinheiro próprios deste modo, salvos no servidor</li>
            <li>Rede social com os jogadores</li>
            <li>Beta: conta, emissora e implantação online; grade e audiência na próxima fase</li>
          </ul>
          <span className="funcao__acao">Entrar no mundo online →</span>
        </button>
      </div>
      <p className="dica centro">Amigos, chat e perfil são da sua conta e valem nos dois modos. <button className="link-botao" onClick={sair}>Sair da conta</button></p>
    </div>
  );
}
