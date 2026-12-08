import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { dataTexto, duracaoTexto } from '../../jogo/tempo';
import { comprar, condicoesRoyalty, descartar, jogadorDe, precoPreEstreia } from '../../jogo/motor';
import ApresentadorTom from './ApresentadorTom';
import { ehAoVivo, ehProprio } from '../../jogo/pauta';
import FolhaContrato from '../../components/FolhaContrato';
import { propostaMercado, type Proposta } from '../../jogo/contratos';
import type { Formato } from '../../jogo/tipos';
import Fundar from './Fundar';

const ABAS: { id: Formato | 'acervo'; nome: string }[] = [
  { id: 'filme', nome: '🎞️ Filmes' },
  { id: 'serie', nome: '📺 Séries e novelas' },
  { id: 'casa', nome: '🎤 Programas da casa' },
  { id: 'acervo', nome: '🎬 Minhas produções' },
];

export default function Mercado() {
  const { estado, agir } = useJogo();
  const [aba, setAba] = useState<Formato | 'acervo'>('filme');
  const [msg, setMsg] = useState<string | null>(null);
  const [folha, setFolha] = useState<Proposta | null>(null);
  if (!estado) return <Fundar />;
  const eu = jogadorDe(estado);

  // "Minhas produções": o que é da emissora (estúdio e jornalismo) e programas antigos sem contrato.
  // O que foi licenciado fica em Contratos.
  const meus = eu.acervo.filter((i) => estado.programas[i.programaId] && (ehProprio(estado, eu, estado.programas[i.programaId]) || !i.contrato));
  const ofertas = estado.mercado.map((id) => estado.programas[id]).filter((p) => p && p.formato === aba).sort((a, b) => Number(!!b.lancamento && b.lancamento > estado.dia) - Number(!!a.lancamento && a.lancamento > estado.dia) || b.qualidade - a.qualidade);

  return (
    <div className="mercado">
      <div className="abas">
        {ABAS.map((a) => (
          <button key={a.id} className={`aba ${aba === a.id ? 'ativo' : ''}`} onClick={() => setAba(a.id)}>
            {a.nome}{a.id === 'acervo' && ` (${meus.length})`}
          </button>
        ))}
      </div>
      <p className="dica">
        Caixa: <strong>{dinheiro(eu.caixa)}</strong> ·{' '}
        {aba === 'filme' && 'Filmes têm um número limitado de exibições e perdem frescor a cada reprise (recuperam com o tempo).'}
        {aba === 'serie' && 'Séries e novelas: cada exibição é um episódio novo. Quando os episódios acabam, saem da grade.'}
        {aba === 'casa' && 'Produções próprias: não têm custo de compra, mas cobram a cada exibição. Nunca acabam.'}
        {aba === 'acervo' && <>Suas produções (estúdio e jornalismo) e programas sem contrato. Os programas licenciados estão em <Link className="link" to="/painel/contratos">📜 Contratos</Link>, com validade, direitos e renovação.</>}
        {' '}Toda hora as produtoras lançam novidades. Filmes e séries são licenciados por contrato (validade, direitos e valor negociáveis); alguns filmes chegam antes da estreia: encomende a pré-estreia.
      </p>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      {aba !== 'acervo' ? (
        <div className="cartoes">
          {ofertas.length === 0 && <div className="vazio">Nada disponível agora. Volte na próxima semana.</div>}
          {ofertas.map((p) => {
            const g = GENEROS[p.genero];
            const pode = p.formato === 'casa' || eu.caixa >= p.preco;
            const futuro = !!p.lancamento && p.lancamento > estado.dia;
            if (futuro) {
              return (
                <div key={p.id} className="cartao-prog cartao-prog--estreia">
                  <div className="cartao-prog__topo">
                    <span className="cartao-prog__emoji">{g.emoji}</span>
                    <span className="selo-mini">estreia {dataTexto(p.lancamento!, false)}</span>
                  </div>
                  <strong>{p.titulo}</strong>
                  <small>{g.nome} · {p.fonte} · {duracaoTexto(p.duracao)} · {p.exibicoes} exibições</small>
                  <div className="qualidade"><span>Expectativa</span><span className="progresso"><i style={{ width: `${p.qualidade}%` }} /></span><b>{p.qualidade}</b></div>
                  <small>🌟 Pré-estreia: a primeira exibição é exclusiva e atrai +35% de público. Ninguém mais compra depois da sua encomenda.</small>
                  <div className="cartao-prog__preco">
                    <span>{dinheiro(precoPreEstreia(p))}</span>
                    <button className="botao botao--principal" onClick={() => setFolha(propostaMercado(estado, p.id, true))}>📄 Encomendar</button>
                  </div>
                </div>
              );
            }
            return (
              <div key={p.id} className="cartao-prog">
                <div className="cartao-prog__topo">
                  <span className="cartao-prog__emoji">{g.emoji}</span>
                  <span className={`selo-classif c${p.classificacao}`}>{p.classificacao === 0 ? 'L' : p.classificacao}</span>
                </div>
                <strong>{p.titulo}</strong>
                <small>{g.nome} · {p.formato === 'casa' ? 'produção própria' : p.ano}{p.fonte ? ` · ${p.fonte}` : ''} · {duracaoTexto(p.duracao)}{p.lancamento ? ' · 🆕 lançamento' : ''}</small>
                <div className="qualidade"><span>Qualidade</span><span className="progresso"><i style={{ width: `${p.qualidade}%` }} /></span><b>{p.qualidade}</b></div>
                <small>
                  {p.formato === 'filme' && `${p.exibicoes} exibições`}
                  {p.formato === 'serie' && `${p.episodios} episódios`}
                  {p.formato === 'casa' && 'Exibições ilimitadas'}
                  {' · melhor em: '}{g.horasBoas.slice(0, 3).map((h) => `${h}h`).join(', ')}
                </small>
                <div className="cartao-prog__preco">
                  <span>{p.formato === 'casa' ? `${dinheiro(p.preco)}/exibição` : dinheiro(p.preco)}</span>
                  {p.formato === 'casa'
                    ? <button className="botao botao--principal" disabled={!pode} onClick={() => setMsg(agir((e) => comprar(e, p.id)) || `"${p.titulo}" foi para o seu acervo. Coloque na grade!`)}>Contratar</button>
                    : <button className="botao botao--principal" onClick={() => setFolha(propostaMercado(estado, p.id))}>📄 Negociar licença</button>}
                </div>
                {p.formato !== 'casa' && <small className="dica">Licença com validade, direitos e valor negociáveis (ou royalty por exibição).</small>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="cartoes">
          {meus.length === 0 && <div className="vazio">Nenhuma produção sua ainda. Crie no 🎥 Estúdio ou contrate um telejornal na aba Programas da casa.</div>}
          {meus.map((item) => {
            const p = estado.programas[item.programaId];
            if (!p) return null;
            const g = GENEROS[p.genero];
            return (
              <div key={p.id} className="cartao-prog">
                <div className="cartao-prog__topo">
                  <span className="cartao-prog__emoji">{g.emoji}</span>
                  <span className={`selo-classif c${p.classificacao}`}>{p.classificacao === 0 ? 'L' : p.classificacao}</span>
                </div>
                <strong>{p.titulo}</strong>
                <small>{g.nome} · Qualidade {p.qualidade} · {duracaoTexto(p.duracao)}</small>
                <div className="qualidade"><span>Frescor</span><span className="progresso"><i style={{ width: `${item.frescor * 100}%` }} /></span><b>{Math.round(item.frescor * 100)}%</b></div>
                <small>
                  {p.formato === 'serie' && (ehAoVivo(p) ? `🔴 Ao vivo · ${item.exibidos} edições exibidas` : `Episódio ${item.episodio} de ${p.episodios}`)}
                  {p.formato === 'filme' && `${item.restantes} exibições restantes`}
                  {p.formato === 'casa' && `${dinheiro(p.preco)} por exibição`}
                  {` · exibido ${item.exibidos}x`}
                  {item.royalty ? ` · royalty ${dinheiro(item.royalty)}/exib.` : ''}
                  {(() => { const k = item.contrato ? estado.contratosLic?.find((x) => x.id === item.contrato) : null; return k ? ` · 📄 contrato até ${dataTexto(k.fim, false)}` : ''; })()}
                </small>
                {item.aguardando && item.aguardando > estado.dia && <small className="selo-mini">🎬 chega em {dataTexto(item.aguardando, false)} · pré-estreia exclusiva</small>}
                {p.formato === 'casa' && (ehProprio(estado, eu, p) ? <ApresentadorTom programaId={p.id} /> : <small className="dica">🎬 Apresentador, quadros e roteiro são da produtora{p.fonte ? ` ${p.fonte}` : ''}.</small>)}
                <button className="botao botao--fantasma" onClick={() => { if (confirm(`Tirar "${p.titulo}" do acervo? Ele sai da grade e não há reembolso.`)) agir((e) => descartar(e, p.id)); }}>
                  Descartar
                </button>
              </div>
            );
          })}
        </div>
      )}
      {folha && <FolhaContrato proposta={folha} onFechar={() => setFolha(null)} />}
    </div>
  );
}
