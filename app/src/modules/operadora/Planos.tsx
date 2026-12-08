import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import type { Estado } from '../../jogo/tipos';
import { canaisDoPlano, criarPlano, editarPlano, excluirPlano, TEC_REDE, type Plano, type Rede } from '../../jogo/redes';

function CartaoPlano({ rede, p, editando, setEditando, fazer, nPlanos }: { rede: Rede; p: Plano; editando: string | null; setEditando: (x: string | null) => void; fazer: (fn: (e: Estado) => string | null | void) => void; nPlanos: number }) {
  const cabo = rede.tipo === 'cabo';
  const incluidos = rede.pacote.filter((k) => k.incluido);
  const passo = cabo ? 10 : 2;
  const planos = { length: nPlanos };
  const [nome, setNome] = useState(p.nome);
  const [desc, setDesc] = useState(p.desc);
  const lista = cabo ? canaisDoPlano(rede, p) : [];
  const tem = !p.requer || rede.pesquisas.includes(p.requer);
  const aberto = editando === p.id;
  const alternar = (id: string) => {
    const atual = p.canais && p.canais.length ? p.canais.filter((x) => x !== '-') : incluidos.map((k) => k.id);
    const novo = atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id];
    fazer((e) => editarPlano(e, p.id, { canais: novo.length === incluidos.length ? [] : novo.length ? novo : ['-'] }));
  };
  return (
    <div className={`plano ${p.id === 'premium' ? 'plano--top' : ''}`}>
      {aberto ? (
        <>
          <input className="plano__nome" value={nome} maxLength={30} onChange={(e) => setNome(e.target.value)} onBlur={() => fazer((e) => editarPlano(e, p.id, { nome }))} />
          <input value={desc} maxLength={80} onChange={(e) => setDesc(e.target.value)} onBlur={() => fazer((e) => editarPlano(e, p.id, { desc }))} placeholder="Descrição" />
        </>
      ) : <strong>{p.nome}</strong>}
      <b className="plano__preco">R$ {p.preco}<small>/mês</small></b>
      {!aberto && <small>{p.desc}</small>}
      <span className="progresso"><i style={{ width: `${Math.round(p.adesao * 100)}%` }} /></span>
      <em>{Math.round(p.adesao * 100)}% dos clientes · {(rede.clientes * p.adesao).toFixed(3)} mi</em>
      {cabo && <small>📺 {lista.length} canais{lista.length ? `: ${lista.slice(0, 4).map((k) => k.nome).join(', ')}${lista.length > 4 ? '…' : ''}` : ''}</small>}
      {!tem && <small className="tec__req">Sem {TEC_REDE[p.requer!].nome}: poucos assinam.</small>}
      <div className="botoes-linha">
        <button className="botao botao--fantasma" onClick={() => fazer((e) => editarPlano(e, p.id, { preco: p.preco - passo }))}>−</button>
        <button className="botao botao--fantasma" onClick={() => fazer((e) => editarPlano(e, p.id, { preco: p.preco + passo }))}>+</button>
        <button className="botao botao--fantasma" onClick={() => setEditando(aberto ? null : p.id)}>{aberto ? 'Pronto' : '✏️ Editar'}</button>
      </div>
      {aberto && cabo && (
        <div className="plano__canais">
          {incluidos.length === 0 ? <small>Negocie canais na aba Pacote primeiro.</small> : incluidos.map((k) => (
            <label key={k.id}><input type="checkbox" checked={lista.some((x) => x.id === k.id)} onChange={() => alternar(k.id)} /> {k.nome}</label>
          ))}
        </div>
      )}
      {aberto && planos.length > 1 && <button className="link-botao" onClick={() => { if (confirm(`Excluir o plano ${p.nome}?`)) { fazer((e) => excluirPlano(e, p.id)); setEditando(null); } }}>🗑️ excluir plano</button>}
    </div>
  );
}

/** Planos de assinatura editáveis: nome, preço, descrição e (no cabo) quais canais entram em cada um. */
export default function Planos({ rede }: { rede: Rede }) {
  const { agir } = useJogo();
  const [editando, setEditando] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cabo = rede.tipo === 'cabo';
  const planos = rede.planos || [];
  const fazer = (fn: Parameters<typeof agir>[0]) => setMsg(agir(fn));
  const incluidos = rede.pacote.filter((k) => k.incluido);
  const passo = cabo ? 10 : 2;


  return (
    <section className="bloco">
      <h3 className="secao-titulo">💳 Seus planos</h3>
      <p className="dica">Dê nome aos planos, escolha o preço e{cabo ? ' quais canais entram em cada um (pacotes por nicho, por exemplo "Kids", "Esporte Total")' : ' a descrição'}. Cada cliente escolhe o plano que vale mais pelo preço. Plano vazio não vende.</p>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      <div className="planos">
        {planos.map((p) => <CartaoPlano key={p.id} rede={rede} p={p} editando={editando} setEditando={setEditando} fazer={fazer} nPlanos={planos.length} />)}
        {planos.length < 6 && <button className="plano plano--novo" onClick={() => fazer(criarPlano)}>＋<small>Criar plano</small></button>}
      </div>
    </section>
  );
}
