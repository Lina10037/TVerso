import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode; nome?: string; compacto?: boolean }
interface Estado { erro: Error | null }

/**
 * Se uma tela der erro, mostra um aviso com "Tentar de novo" em vez de deixar a página toda preta.
 * O resto do jogo (menu, relógio, celular) continua funcionando.
 */
export default class ProtecaoErro extends Component<Props, Estado> {
  state: Estado = { erro: null };
  static getDerivedStateFromError(erro: Error): Estado { return { erro }; }
  componentDidCatch(erro: Error) { console.error(`[TVerso] erro em ${this.props.nome || 'tela'}:`, erro); }
  render() {
    if (!this.state.erro) return this.props.children;
    if (this.props.compacto) return <button className="botao botao--fantasma" onClick={() => this.setState({ erro: null })}>⚠️ Toque para recarregar</button>;
    return (
      <div className="erro-tela">
        <strong>📺 Ops! Esta tela saiu do ar.</strong>
        <p>Seu jogo está salvo. Toque em "Tentar de novo"; se continuar, mande um print desta mensagem.</p>
        <code>{this.props.nome ? `${this.props.nome}: ` : ''}{this.state.erro.message}</code>
        <div className="botoes-linha">
          <button className="botao botao--principal" onClick={() => this.setState({ erro: null })}>🔄 Tentar de novo</button>
          <button className="botao botao--fantasma" onClick={() => { location.hash = '#/'; location.reload(); }}>Voltar ao início</button>
        </div>
      </div>
    );
  }
}
