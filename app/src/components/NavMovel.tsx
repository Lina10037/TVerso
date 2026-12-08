import { useState, type ReactNode } from 'react';

export interface ItemNav { id: string; icone: string; nome: string; selo?: number }

/**
 * Barra de navegação de baixo, só no celular: as 4 telas principais à mão do polegar
 * e o resto numa gaveta "Mais" que sobe de baixo.
 */
export default function NavMovel({ itens, atual, onIr, principais = 4, extra }: {
  itens: ItemNav[]; atual: string; onIr: (id: string) => void; principais?: number; extra?: ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  const fixos = itens.slice(0, principais);
  const resto = itens.slice(principais);
  const noResto = resto.some((x) => x.id === atual);
  const ir = (id: string) => { setAberta(false); onIr(id); window.scrollTo?.({ top: 0 }); };
  return (
    <>
      <nav className="nav-movel" aria-label="Navegação">
        {fixos.map((x) => (
          <button key={x.id} className={x.id === atual ? 'ativo' : ''} onClick={() => ir(x.id)}>
            <span>{x.icone}{!!x.selo && <i>{x.selo}</i>}</span><small>{curto(x.nome)}</small>
          </button>
        ))}
        {(resto.length > 0 || extra) && (
          <button className={noResto || aberta ? 'ativo' : ''} onClick={() => setAberta(!aberta)}>
            <span>{noResto ? resto.find((x) => x.id === atual)!.icone : '☰'}</span><small>{noResto ? curto(resto.find((x) => x.id === atual)!.nome) : 'Mais'}</small>
          </button>
        )}
      </nav>
      {aberta && (
        <div className="gaveta-fundo" onClick={() => setAberta(false)}>
          <div className="gaveta" onClick={(e) => e.stopPropagation()}>
            <span className="gaveta__alca" />
            <div className="gaveta__grade">
              {resto.map((x) => (
                <button key={x.id} className={x.id === atual ? 'ativo' : ''} onClick={() => ir(x.id)}>
                  <span>{x.icone}{!!x.selo && <i>{x.selo}</i>}</span><small>{x.nome}</small>
                </button>
              ))}
            </div>
            {extra && <div className="gaveta__extra" onClick={() => setAberta(false)}>{extra}</div>}
          </div>
        </div>
      )}
    </>
  );
}

/** Separa "📺 Central" em ícone e nome. */
export function separar(rotulo: string): { icone: string; nome: string } {
  const m = rotulo.match(/^(\S+)\s+(.*)$/u);
  return m ? { icone: m[1], nome: m[2] } : { icone: '•', nome: rotulo };
}

/** Nome curto para a barra de baixo: "Grade semanal" → "Grade". */
const curto = (nome: string) => (nome.length > 9 ? nome.split(/\s+/)[0] : nome);
