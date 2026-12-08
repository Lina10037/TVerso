import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FUNCOES, ORDEM_FUNCOES, type FuncaoId } from './funcoes';

interface Props {
  atual: FuncaoId | null;
  onTrocar: (f: FuncaoId) => void;
}

/** Tela compacta para trocar de função depois da primeira escolha. Os dados não se perdem. */
export default function TrocarFuncao({ atual, onTrocar }: Props) {
  const navigate = useNavigate();
  const [escolhida, setEscolhida] = useState<FuncaoId | null>(null);

  return (
    <div className="trocar">
      <header className="trocar__cab">
        <button className="botao botao--fantasma" onClick={() => navigate('/painel')}>← Voltar ao jogo</button>
        <h1>Trocar função</h1>
        <p>Sua emissora, seu dinheiro e tudo o que você fez continuam salvos. Ao voltar para uma função, você encontra tudo como deixou.</p>
      </header>

      <div className="trocar__lista">
        {ORDEM_FUNCOES.map((id) => {
          const f = FUNCOES[id];
          const eAtual = id === atual;
          return (
            <button
              key={id}
              className={`trocar__item ${eAtual ? 'atual' : ''} ${escolhida === id ? 'escolhida' : ''}`}
              style={{ '--cor-funcao': f.cor } as React.CSSProperties}
              disabled={f.breve || eAtual}
              onClick={() => setEscolhida(id)}
            >
              <span className="trocar__icone">{f.icone}</span>
              <span className="trocar__txt">
                <strong>{f.nome}</strong>
                <small>{f.resumo}</small>
              </span>
              <em>{eAtual ? 'atual' : f.breve ? 'em breve' : escolhida === id ? '✓' : ''}</em>
            </button>
          );
        })}
      </div>

      <button
        className="botao botao--principal botao--grande"
        disabled={!escolhida}
        onClick={() => { if (escolhida) { onTrocar(escolhida); navigate('/painel'); } }}
      >
        {escolhida ? `Trocar para ${FUNCOES[escolhida].nome}` : 'Escolha uma função'}
      </button>
    </div>
  );
}
