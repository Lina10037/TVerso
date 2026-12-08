import NavMovel from './NavMovel';
import { useMobile } from '../hooks/useMobile';
import ProtecaoErro from './ProtecaoErro';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { FUNCOES, MENU_COMUM, type ItemMenu } from '../modules/comum/funcoes';
import type { Sessao } from '../services/sessao';
import Relogio from '../modules/rede/Relogio';
import BotaoSom from './BotaoSom';
import AlertaPlantao from './AlertaPlantao';
import { useJogo } from '../jogo/JogoContext';
import { nomeDoMes } from '../jogo/premios';

interface Props {
  sessao: Sessao;
  onSair: () => void;
  onTrocarModo: () => void;
}

export default function Painel({ sessao, onSair, onTrocarModo }: Props) {
  const funcao = FUNCOES[sessao.funcao!];
  const [menuAberto, setMenuAberto] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const mobile = useMobile();

  const { estado } = useJogo();
  const cerimonia = estado?.cerimoniaNova && !location.pathname.endsWith('/tapete-vermelho') ? estado.cerimoniaNova : null;
  const itemAtual = [...funcao.menu, ...MENU_COMUM].find((i) => location.pathname.endsWith(`/${i.slug}`));

  const link = (item: ItemMenu) => (
    <NavLink
      key={item.slug}
      to={`/painel/${item.slug}`}
      className={({ isActive }) => `menu__item ${isActive ? 'ativo' : ''}`}
      onClick={() => setMenuAberto(false)}
    >
      <span className="menu__icone">{item.icone}</span>
      {item.nome}
    </NavLink>
  );

  return (
    <div className="painel" style={{ '--cor-funcao': funcao.cor } as React.CSSProperties}>
      <aside className={`lateral ${menuAberto ? 'aberta' : ''}`}>
        <div className="lateral__topo">
          <Logo />
          <span className="ao-vivo">● NO AR</span>
        </div>

        <div className="cartao-funcao">
          <span className="cartao-funcao__icone">{funcao.icone}</span>
          <div>
            <strong>@{sessao.nome}</strong>
            <small>{funcao.nome}</small>
          </div>
        </div>

        <nav className="menu">
          <NavLink end to="/painel" className={({ isActive }) => `menu__item ${isActive ? 'ativo' : ''}`} onClick={() => setMenuAberto(false)}>
            <span className="menu__icone">🏠</span>
            Início
          </NavLink>
          <p className="menu__grupo">{funcao.titulo}</p>
          {funcao.menu.map(link)}
          <p className="menu__grupo">TVerso</p>
          {MENU_COMUM.map(link)}
        </nav>

        <div className="lateral__rodape">
          <button className="botao botao--fantasma" onClick={onTrocarModo}>
            🌍 Ir para o multiplayer
          </button>
          <button className="botao botao--fantasma" onClick={() => navigate('/trocar-funcao')}>
            🔁 Trocar função
          </button>
          <button className="botao botao--fantasma" onClick={onSair}>
            ⏻ Sair da conta
          </button>
        </div>
      </aside>

      {menuAberto && <div className="sombra" onClick={() => setMenuAberto(false)} />}

      <div className="conteudo">
        <header className="topo">
          <button className="topo__menu" aria-label="Abrir menu" onClick={() => setMenuAberto(true)}>
            ☰
          </button>
          <div className="topo__titulo">
            <small>Single player · {funcao.nome}</small>
            <h1>{itemAtual ? itemAtual.nome : 'Início'}</h1>
          </div>
          <BotaoSom />
          {!mobile && <button className="troca-modo" onClick={onTrocarModo} title="Trocar para o multiplayer">🕹️ Single <span>⇄</span> 🌍 Multi</button>}
          {sessao.funcao === 'rede' || sessao.funcao === 'produtora' || sessao.funcao === 'operadora' || sessao.funcao === 'streaming' ? (
            <Relogio />
          ) : (
            <div className="topo__semana">
              <small>Semana</small>
              <strong>1</strong>
            </div>
          )}
        </header>
        <main className="principal">
          {cerimonia && (
            <button className="aviso-cerimonia" onClick={() => navigate('/painel/tapete-vermelho')}>
              <span>🏆</span>
              <b>Tapete Vermelho de {nomeDoMes(cerimonia)}</b>
              <small>A cerimônia aconteceu! Toque para assistir e ver quem ganhou.</small>
            </button>
          )}
          <ProtecaoErro key={location.pathname} nome={location.pathname.replace('/painel', '') || 'início'}><Outlet context={{ sessao }} /></ProtecaoErro>
          {mobile && (
            <NavMovel
              atual={itemAtual?.slug || 'inicio'}
              onIr={(id) => navigate(id === 'inicio' ? '/painel' : `/painel/${id}`)}
              itens={[{ id: 'inicio', icone: '🏠', nome: 'Início' }, ...[...funcao.menu, ...MENU_COMUM].map((i) => ({ id: i.slug, icone: i.icone, nome: i.nome }))]}
              extra={(
                <div className="gaveta__acoes">
                  <button className="botao botao--fantasma" onClick={onTrocarModo}>🌍 Multiplayer</button>
                  <button className="botao botao--fantasma" onClick={() => navigate('/trocar-funcao')}>🔁 Trocar função</button>
                  <button className="botao botao--fantasma" onClick={onSair}>⏻ Sair</button>
                </div>
              )}
            />
          )}
          {sessao.funcao === 'rede' && <AlertaPlantao onIrRedacao={() => navigate('/painel/redacao')} />}
        </main>
      </div>
    </div>
  );
}
