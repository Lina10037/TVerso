import { useEffect, useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { indicacoesDoJogador, mesDoDia, nomeDoMes, trofeusDoJogador, type Categoria, type Cerimonia } from '../../jogo/premios';
import { GENEROS } from '../../jogo/dados';
import { dataTexto } from '../../jogo/tempo';
import { destravar, efeito } from '../../jogo/som';

/** Primeiro dia do mês seguinte (texto). */
function proximaCerimonia(dia: number) {
  const d = new Date(dia * 86_400_000);
  const prox = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 86_400_000;
  return { texto: dataTexto(prox, false), faltam: prox - dia };
}

function Trofeu({ grande }: { grande?: boolean }) {
  return <span className={`trofeu ${grande ? 'trofeu--grande' : ''}`} aria-hidden>🏆</span>;
}

/** Uma categoria: indicados e, depois do envelope, o vencedor. */
function CartaoCategoria({ cat, revelado, onRevelar }: { cat: Categoria; revelado: boolean; onRevelar?: () => void }) {
  return (
    <div className={`categoria-premio ${revelado ? 'revelado' : ''}`}>
      <div className="categoria-premio__cab">
        <span>{cat.emoji}</span>
        <strong>{cat.nome}</strong>
      </div>
      <ul className="indicados">
        {cat.indicados.map((i) => (
          <li key={i.id} className={`${revelado && i.id === cat.vencedor.id ? 'vencedor' : ''} ${i.doJogador ? 'meu' : ''}`}>
            <span className="indicados__nome">{revelado && i.id === cat.vencedor.id && <Trofeu />} {i.nome}{i.doJogador && <em>você</em>}</span>
            <small>{i.detalhe}</small>
          </li>
        ))}
      </ul>
      {!revelado && onRevelar && <button className="botao botao--principal envelope" onClick={onRevelar}>✉️ Abrir o envelope</button>}
      {revelado && (
        <div className="categoria-premio__vencedor">
          <small>E o troféu vai para…</small>
          <strong>{cat.vencedor.nome}</strong>
          <span>{cat.vencedor.detalhe}</span>
        </div>
      )}
    </div>
  );
}

/** Cerimônia ao vivo: revela categoria por categoria. */
function AoVivo({ cer, onFim }: { cer: Cerimonia; onFim: () => void }) {
  const [i, setI] = useState(0);
  const [aberto, setAberto] = useState(false);
  const cat = cer.categorias[i];
  const ultimo = i === cer.categorias.length - 1;
  useEffect(() => { destravar(); efeito('fanfarra'); }, []);
  const revelar = () => { setAberto(true); efeito('aplausos'); if (cat.vencedor.doJogador) setTimeout(() => efeito('fanfarra'), 400); };
  return (
    <div className="tapete-vivo">
      <div className="tapete-vivo__palco">
        <span className="holofote holofote--a" /><span className="holofote holofote--b" />
        <small>AO VIVO · {cer.titulo}</small>
        <span className="tapete-vivo__passo">Categoria {i + 1} de {cer.categorias.length}</span>
      </div>
      <CartaoCategoria cat={cat} revelado={aberto} onRevelar={revelar} />
      {aberto && (
        <button className="botao botao--principal" onClick={() => { if (ultimo) onFim(); else { setI(i + 1); setAberto(false); } }}>
          {ultimo ? 'Encerrar a cerimônia' : 'Próxima categoria →'}
        </button>
      )}
      <button className="link-botao" onClick={onFim}>Pular e ver todos os vencedores</button>
    </div>
  );
}

/** Tapete Vermelho: premiação mensal com troféus para emissoras, programas e talentos. */
export default function TapeteVermelho() {
  const { estado, agir } = useJogo();
  const [aoVivo, setAoVivo] = useState<string | null>(() => estado?.cerimoniaNova || null);
  const [aberta, setAberta] = useState<string | null>(null);
  if (!estado) return <div className="vazio">Comece um jogo para participar do Tapete Vermelho.</div>;

  const cerimonias = estado.premios || [];
  const meus = trofeusDoJogador(estado);
  const prox = proximaCerimonia(estado.dia);
  const vivo = cerimonias.find((c) => c.mes === aoVivo);
  const terminar = () => { setAoVivo(null); agir((e) => { e.cerimoniaNova = undefined; }); };

  // corrida do mês: líderes de audiência até agora
  const corrida = Object.entries(estado.mes?.prog || {})
    .map(([id, x]) => ({ p: estado.programas[id], c: estado.canais.find((k) => k.id === x.canal), media: x.soma / Math.max(1, x.n), n: x.n }))
    .filter((x) => x.p && x.c && x.n >= 30)
    .sort((a, b) => b.p!.qualidade * 0.6 + b.media * 8 - (a.p!.qualidade * 0.6 + a.media * 8))
    .slice(0, 5);

  if (vivo) return <AoVivo cer={vivo} onFim={terminar} />;

  return (
    <div className="tapete">
      <header className="tapete__cab">
        <Trofeu grande />
        <div>
          <span className="selo">PREMIAÇÃO MENSAL</span>
          <h2>Tapete Vermelho</h2>
          <p>Todo mês o júri do TVerso premia os melhores programas, talentos e a emissora do mês. Conta a qualidade e a audiência do mês inteiro. Quem ganha sobe no prestígio, e o programa premiado atrai mais público.</p>
          <small>Próxima cerimônia: <b>{prox.texto}</b> ({prox.faltam === 1 ? 'amanhã' : `em ${prox.faltam} dias`}) · {nomeDoMes(mesDoDia(estado.dia))} em disputa</small>
        </div>
      </header>

      <section className="bloco">
        <h3 className="secao-titulo">🏅 Sua estante ({meus.length} troféus · {indicacoesDoJogador(estado)} indicações)</h3>
        {meus.length === 0 ? <p className="dica">Nenhum troféu ainda. Programas bons, bem encaixados na grade e com audiência alta são indicados.</p> : (
          <div className="estante">
            {meus.map(({ cer, cat }) => (
              <div key={cer.mes + cat.id} className="estante__item">
                <Trofeu />
                <strong>{cat.nome}</strong>
                <small>{cat.vencedor.nome}</small>
                <small>{nomeDoMes(cer.mes)}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bloco">
        <h3 className="secao-titulo">📊 Corrida de {nomeDoMes(mesDoDia(estado.dia))}</h3>
        {corrida.length === 0 ? <p className="dica">Os favoritos aparecem depois das primeiras exibições do mês.</p> : (
          <div className="ranking">
            {corrida.map((x, k) => (
              <div key={x.p!.id} className={`ranking__linha ${x.c!.jogador ? 'eu' : ''}`}>
                <b className="ranking__pos">{k + 1}º</b>
                <span className="ranking__nome">
                  <strong>{GENEROS[x.p!.genero].emoji} {x.p!.titulo}</strong>
                  <small>{x.c!.nome} · qualidade {x.p!.qualidade} · média {x.media.toFixed(1)} pts</small>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bloco">
        <h3 className="secao-titulo">🎞️ Cerimônias</h3>
        {cerimonias.length === 0 && <p className="dica">A primeira cerimônia acontece na virada do mês.</p>}
        {cerimonias.map((cer) => (
          <div key={cer.mes} className="cerimonia">
            <button className="cerimonia__cab" onClick={() => setAberta(aberta === cer.mes ? null : cer.mes)}>
              <strong>{cer.titulo}</strong>
              <small>{cer.categorias.filter((c) => c.vencedor.doJogador).length} troféus seus · {cer.categorias.length} categorias</small>
              <span>{aberta === cer.mes ? '▲' : '▼'}</span>
            </button>
            {aberta === cer.mes && (
              <>
                <button className="botao botao--fantasma" onClick={() => setAoVivo(cer.mes)}>▶️ Rever a cerimônia</button>
                <div className="categorias-premio">
                  {cer.categorias.map((c) => <CartaoCategoria key={c.id} cat={c} revelado />)}
                </div>
              </>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
