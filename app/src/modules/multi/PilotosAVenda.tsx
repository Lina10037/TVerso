import { useCallback, useEffect, useState } from 'react';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { duracaoTexto } from '../../jogo/tempo';
import { porId } from '../../jogo/talentos';
import { supabase, traduzirErro } from '../../services/supabase';
import type { GeneroId } from '../../jogo/tipos';

interface Piloto {
  id: string; titulo: string; genero: GeneroId; qualidade: number | null; episodios: number; duracao: number; custo_episodio: number | null;
  imagem: string | null; dono: string;
  dados: { logline?: string; sinopse?: string; roteiro?: string; classificacao?: number; personagens?: { nome: string; descricao: string; atorId?: string }[]; diretorId?: string };
}
interface MinhaProposta { id: string; producao_id: string; valor_episodio: number; status: string }

/** Emissora online: pilotos de produtoras de outros jogadores, para ler e fazer proposta. */
export default function PilotosAVenda({ uid, caixa, onMudou }: { uid: string; caixa: number; onMudou: () => void }) {
  const [pilotos, setPilotos] = useState<Piloto[]>([]);
  const [produtoras, setProdutoras] = useState<Record<string, string>>({});
  const [minhas, setMinhas] = useState<MinhaProposta[]>([]);
  const [lendo, setLendo] = useState<Piloto | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('producoes')
      .select('id, titulo, genero, qualidade, episodios, duracao, custo_episodio, imagem, dono, dados')
      .eq('status', 'oferecida').neq('dono', uid).order('atualizado_em', { ascending: false }).limit(30);
    if (error) { setMsg(/does not exist|Could not find/i.test(error.message) ? 'O servidor ainda não tem a Produtora. Rode o script 004_produtoras.sql.' : traduzirErro(error.message)); return; }
    const lista = (data || []) as Piloto[];
    setPilotos(lista);
    const donos = [...new Set(lista.map((p) => p.dono))];
    if (donos.length) {
      const { data: prods } = await supabase.from('produtoras').select('dono, nome').in('dono', donos);
      setProdutoras(Object.fromEntries((prods || []).map((x) => [x.dono, x.nome])));
    }
    const { data: props } = await supabase.from('propostas').select('id, producao_id, valor_episodio, status').eq('dono_emissora', uid).order('criado_em', { ascending: false }).limit(30);
    setMinhas((props || []) as MinhaProposta[]);
  }, [uid]);

  useEffect(() => { carregar(); }, [carregar]);

  const propor = async (p: Piloto) => {
    const valor = Math.round(Number(valores[p.id] || 0) * 1000);
    if (!valor) return setMsg('Digite o valor por episódio (em mil reais).');
    const { error } = await supabase.rpc('fazer_proposta', { p_producao: p.id, p_valor: valor });
    setMsg(error ? traduzirErro(error.message) : `Proposta enviada para "${p.titulo}": ${dinheiro(valor)} por episódio.`);
    carregar();
    onMudou();
  };
  const cancelar = async (id: string) => {
    const { error } = await supabase.rpc('responder_proposta', { p_id: id, p_acao: 'cancelar' });
    setMsg(error ? traduzirErro(error.message) : 'Proposta cancelada.');
    carregar();
  };

  return (
    <section className="bloco">
      <h3 className="secao-titulo">🎬 Pilotos à venda (produtoras de outros jogadores)</h3>
      <p className="dica">Leia a sinopse e o roteiro do piloto e faça sua proposta por episódio. Você só paga se a produtora aceitar. Caixa disponível: {dinheiro(caixa)}.</p>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      {pilotos.length === 0 && <div className="vazio">Nenhum piloto à venda agora.</div>}
      <div className="cartoes">
        {pilotos.map((p) => {
          const g = GENEROS[p.genero];
          const minha = minhas.find((m) => m.producao_id === p.id && m.status === 'pendente');
          return (
            <div key={p.id} className="cartao-prog">
              <div className="cartao-prog__topo">
                <span className="cartao-prog__emoji">{p.imagem ? <img className="mini-poster" src={p.imagem} alt="" /> : g?.emoji}</span>
                {p.qualidade !== null && <span className="selo-status">nota {p.qualidade}</span>}
              </div>
              <strong>{p.titulo}</strong>
              <small>{produtoras[p.dono] || 'Produtora'} · {g?.nome} · {p.episodios} ep. de {duracaoTexto(p.duracao)}</small>
              {p.dados.logline && <p className="dica">{p.dados.logline}</p>}
              <button className="botao botao--fantasma" onClick={() => setLendo(p)}>📖 Ler roteiro e ficha</button>
              {minha ? (
                <div className="botoes-linha"><small>Sua proposta: {dinheiro(Number(minha.valor_episodio))}/ep.</small><button className="botao botao--fantasma" onClick={() => cancelar(minha.id)}>Cancelar</button></div>
              ) : (
                <div className="linha-input">
                  <input type="number" min={1} placeholder="Mil R$ por ep." value={valores[p.id] || ''} onChange={(e) => setValores({ ...valores, [p.id]: e.target.value })} />
                  <button className="botao botao--principal" onClick={() => propor(p)}>Propor</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {lendo && (
        <div className="modal" onClick={() => setLendo(null)}>
          <div className="modal__caixa modal__caixa--lista modal__caixa--largo" onClick={(e) => e.stopPropagation()}>
            <div className="modal__cab"><h2>{lendo.titulo}</h2><button className="fechar" onClick={() => setLendo(null)}>✕</button></div>
            <div className="opcoes leitura">
              <p><b>{GENEROS[lendo.genero]?.nome}</b> · {lendo.episodios} episódios de {duracaoTexto(lendo.duracao)} · {lendo.dados.classificacao ? `${lendo.dados.classificacao} anos` : 'Livre'}</p>
              {lendo.dados.logline && <p><i>{lendo.dados.logline}</i></p>}
              {lendo.dados.sinopse && <p>{lendo.dados.sinopse}</p>}
              <h4>Elenco</h4>
              <ul>
                {(lendo.dados.personagens || []).map((c, i) => <li key={i}><b>{c.nome || 'Personagem'}</b> — {c.descricao} {c.atorId && `· ${porId(c.atorId)?.nome}`}</li>)}
                {lendo.dados.diretorId && <li>Direção: {porId(lendo.dados.diretorId)?.nome}</li>}
              </ul>
              <h4>Roteiro do piloto</h4>
              <pre className="roteiro-leitura">{lendo.dados.roteiro || '(sem roteiro)'}</pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
