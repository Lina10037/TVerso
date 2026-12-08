import { useMemo, useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS } from '../../jogo/dados';
import { NICHOS_CANAIS, canaisDisponiveis, chanceCanal, proporCanal, removerCanal, type CanalDisponivel, type Rede } from '../../jogo/redes';

/** Multiplayer: emissoras de jogadores entram por convite/proposta no servidor. */
export interface PacoteMulti {
  propostas: { id: string; emissora: string; nome: string; de: 'rede' | 'emissora'; valor: number }[];
  convidar: (emissoraId: string, valor: number) => Promise<string | null>;
  responder: (id: string, aceitar: boolean) => Promise<string | null>;
  remover: (emissoraId: string) => Promise<string | null>;
}

const real = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

/** Pacote de canais da operadora: o que já está no ar e a busca de canais para negociar, por nicho. */
export default function Pacote({ rede, multi }: { rede: Rede; multi?: PacoteMulti }) {
  const { estado, agir } = useJogo();
  const [nicho, setNicho] = useState<string>('todos');
  const [busca, setBusca] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [oferta, setOferta] = useState<Record<string, number>>({});
  const disponiveis = useMemo(() => (estado ? canaisDisponiveis(estado, rede) : []), [estado, rede]);
  if (!estado) return null;
  const meus = rede.pacote.filter((k) => k.incluido);
  const filtrar = (c: { nicho: string; nome: string }) => (nicho === 'todos' || c.nicho === nicho || (nicho === 'Emissoras' && c.nicho === 'Emissora')) && c.nome.toLowerCase().includes(busca.toLowerCase());
  const custoTotal = meus.reduce((t, k) => t + k.custo, 0);
  const remotoId = (id: string) => id.replace(/^r:/, '');

  const propor = async (c: CanalDisponivel) => {
    const valor = oferta[c.id] ?? c.pedido;
    if (multi && c.emissora && c.emissora.startsWith('r:')) {
      const erro = await multi.convidar(remotoId(c.emissora), valor);
      setMsg(erro || `✉️ Convite enviado para ${c.nome}. O dono da emissora vai responder.`);
      return;
    }
    const erro = agir((e) => proporCanal(e, c.id, valor));
    setMsg(erro || `✅ ${c.nome} aceitou e entrou no seu pacote!`);
  };
  const tirar = async (id: string, emissora?: string) => {
    if (!confirm('Tirar este canal do pacote?')) return;
    if (multi && emissora?.startsWith('r:')) { const erro = await multi.remover(remotoId(emissora)); if (erro) { setMsg(erro); return; } }
    agir((e) => removerCanal(e, id));
  };

  return (
    <section className="pacote">
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      {multi && multi.propostas.length > 0 && (
        <div className="bloco">
          <h3 className="secao-titulo">📨 Propostas de emissoras</h3>
          <div className="licencas">
            {multi.propostas.map((p) => (
              <div key={p.id} className="licenca">
                <strong>📡 {p.nome}</strong>
                <small>{p.de === 'emissora' ? 'quer entrar no seu pacote' : 'convite enviado por você · aguardando'}</small>
                {p.de === 'emissora' && (
                  <div className="botoes-linha">
                    <button className="botao botao--principal" onClick={async () => setMsg((await multi.responder(p.id, true)) || `${p.nome} entrou no seu pacote!`)}>Aceitar</button>
                    <button className="botao botao--fantasma" onClick={async () => setMsg((await multi.responder(p.id, false)) || 'Proposta recusada.')}>Recusar</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bloco">
        <h3 className="secao-titulo">📺 No seu pacote · {meus.length} canais</h3>
        {meus.length === 0 ? <div className="vazio">Seu pacote está vazio: sem canais, ninguém assina. Procure canais abaixo e negocie.</div> : (
          <div className="pacote__lista">
            {meus.map((k) => (
              <div key={k.id} className="pacote__canal">
                <span className="pacote__emoji">{k.emissora ? '📡' : k.generos?.[0] ? GENEROS[k.generos[0]].emoji : '📺'}</span>
                <div><strong>{k.nome}</strong><small>{k.nicho} · popularidade {k.popularidade} · {k.custo ? `${real(k.custo)}/assinante` : 'sem custo'}</small></div>
                <button className="botao botao--fantasma" onClick={() => tirar(k.id, k.emissora)}>✕</button>
              </div>
            ))}
          </div>
        )}
        {meus.length > 0 && <p className="dica">Custo dos canais: {real(custoTotal)} por assinante por mês. Monte os planos (nomes, preços e quais canais) em 💳 Planos.</p>}
      </div>

      <div className="bloco">
        <h3 className="secao-titulo">🔎 Procurar canais</h3>
        <p className="dica">Escolha o nicho, ofereça um valor por assinante e entre em contato. Nem sempre aceitam: pesam a avaliação e o sinal da sua rede, quantos clientes você tem, as tecnologias pesquisadas e o valor. Canais exclusivos só fecham com uma operadora; os outros aceitam vários contratos.</p>
        <div className="abas abas--rolar">
          {['todos', ...NICHOS_CANAIS].map((n) => <button key={n} className={`aba ${nicho === n ? 'ativo' : ''}`} onClick={() => setNicho(n)}>{n === 'todos' ? 'Todos' : n}</button>)}
        </div>
        <input className="busca" placeholder="Buscar canal…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="pacote__lista">
          {disponiveis.filter(filtrar).map((c) => {
            const valor = oferta[c.id] ?? c.pedido;
            const remoto = !!c.emissora?.startsWith('r:');
            const espera = (rede.recusas?.[c.id] || 0) > estado.dia;
            const chance = Math.round(chanceCanal(estado, rede, c, valor) * 100);
            return (
              <div key={c.id} className={`pacote__canal ${c.motivo ? 'bloqueado' : ''}`}>
                <span className="pacote__emoji">{c.emissora ? '📡' : GENEROS[c.generos[0]]?.emoji || '📺'}</span>
                <div>
                  <strong>{c.nome}{!c.multi && <em className="selo-mini">exclusivo</em>}{remoto && <em className="selo-mini">👤 jogador</em>}</strong>
                  <small>{c.nicho} · popularidade {c.pop}{c.pedido ? ` · pede ${real(c.pedido)}/assinante` : ''}{c.motivo ? ` · ${c.motivo}` : remoto ? ' · o dono decide' : ` · chance ~${chance}%`}</small>
                  {!!c.pedido && !c.motivo && (
                    <div className="pacote__oferta">
                      <input type="range" min={Math.round(c.pedido * 50) / 100} max={Math.round(c.pedido * 150) / 100} step={0.05} value={valor} onChange={(e) => setOferta({ ...oferta, [c.id]: Number(e.target.value) })} />
                      <b>{real(valor)}</b>
                    </div>
                  )}
                </div>
                <button className="botao botao--principal" disabled={!!c.motivo || espera} onClick={() => propor(c)}>{espera ? 'Amanhã' : remoto ? 'Convidar' : 'Negociar'}</button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
