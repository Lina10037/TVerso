import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo';
import { FUNCOES, ORDEM_FUNCOES, type FuncaoId } from './funcoes';

interface Props {
  atual: FuncaoId | null;
  onEscolher: (f: FuncaoId) => void;
}

export default function EscolherFuncao({ atual, onEscolher }: Props) {
  const navigate = useNavigate();

  const escolher = (id: FuncaoId) => {
    onEscolher(id);
    navigate('/painel');
  };

  return (
    <div className="escolha">
      <header className="escolha__topo">
        <Logo />
        <h1>Escolha sua função</h1>
        <p>Cada função joga de um jeito. Como Telespectador você pode mudar de função depois.</p>
      </header>

      <div className="escolha__grade">
        {ORDEM_FUNCOES.map((id) => {
          const f = FUNCOES[id];
          return (
            <button
              key={id}
              className={`funcao ${atual === id ? 'funcao--atual' : ''} ${f.breve ? 'funcao--breve' : ''}`}
              disabled={f.breve}
              style={{ '--cor-funcao': f.cor } as React.CSSProperties}
              onClick={() => escolher(id)}
            >
              <span className="funcao__icone">{f.icone}</span>
              <h2>{f.nome} {f.breve && <em className="selo-mini">em breve</em>}</h2>
              <p>{f.resumo}</p>
              <ul>
                {f.recursos.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <span className="funcao__acao">{f.breve ? 'Em construção' : atual === id ? 'Função atual →' : `Jogar como ${f.nome} →`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
