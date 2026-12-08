import { useState } from 'react';
import { bonusConcessao, dinheiro } from '../jogo/dados';

/** Concessão: o jogador digita o número do canal (2 a 69) e vê se está disponível. */
export default function EscolherNumero({ ocupados, preco, onComprar }: { ocupados: Record<number, string>; preco: (n: number) => number; onComprar: (n: number) => void }) {
  const [texto, setTexto] = useState('');
  const n = Number(texto);
  const valido = texto !== '' && Number.isInteger(n) && n >= 2 && n <= 69;
  const dono = valido ? ocupados[n] : undefined;
  const livres = Array.from({ length: 68 }, (_, i) => i + 2).filter((x) => !ocupados[x]);
  const sugestoes = [...livres.filter((x) => x <= 13).slice(0, 3), ...livres.filter((x) => x > 13).slice(0, 3)];
  return (
    <div className="escolher-numero">
      <p>Digite o número do canal que você quer (2 a 69). <b>VHF (2–13)</b>: +5% de cobertura e mais caro. <b>UHF (14–69)</b>: mais barato.</p>
      <div className="escolher-numero__linha">
        <span className="escolher-numero__tv">CH</span>
        <input inputMode="numeric" value={texto} maxLength={2} placeholder="00" onChange={(e) => setTexto(e.target.value.replace(/\D/g, ''))} />
        <button className="botao botao--principal" disabled={!valido || !!dono} onClick={() => onComprar(n)}>
          {valido && !dono ? `Comprar · ${dinheiro(preco(n))}` : 'Comprar'}
        </button>
      </div>
      {texto !== '' && (
        !valido ? <small className="neg">❌ Número inválido: use de 2 a 69.</small>
          : dono ? <small className="neg">❌ Canal {n} ocupado por <b>{dono}</b>.</small>
            : <small className="pos">✅ Canal {n} disponível! {n <= 13 ? 'VHF' : 'UHF'}{bonusConcessao(n) ? ' · +5% de cobertura' : ''} · {dinheiro(preco(n))}</small>
      )}
      <small className="dica">Livres agora: {sugestoes.map((x) => <button key={x} className="link-botao" onClick={() => setTexto(String(x))}>{x}</button>)}</small>
    </div>
  );
}
