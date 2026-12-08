import { useCallback, useEffect, useState } from 'react';
import { supabase, traduzirErro } from '../services/supabase';

interface Linha { id: string; rede: string; de: 'rede' | 'emissora'; status: string; valor: number; nome?: string }

/** Multiplayer (emissora): convites de operadoras de jogadores e propostas enviadas. */
export default function PropostasCabo({ emissoraId, recarregar }: { emissoraId: string; recarregar: () => Promise<void> }) {
  const [lista, setLista] = useState<Linha[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('propostas_pacote').select('id, rede, de, status, valor').eq('emissora', emissoraId).eq('status', 'aberta');
    if (error || !data) return;
    const ids = [...new Set(data.map((x) => x.rede as string))];
    const { data: redes } = ids.length ? await supabase.from('redes').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((redes || []).map((r) => [r.id, r.nome]));
    setLista((data as Linha[]).map((x) => ({ ...x, nome: nomes[x.rede] })));
  }, [emissoraId]);
  useEffect(() => { carregar(); const t = window.setInterval(carregar, 30000); return () => window.clearInterval(t); }, [carregar]);
  if (!lista.length && !msg) return null;
  const responder = async (id: string, aceitar: boolean) => {
    const { error } = await supabase.rpc('responder_pacote', { p_id: id, p_aceitar: aceitar });
    setMsg(error ? traduzirErro(error.message) : aceitar ? 'Contrato assinado! Seu canal entrou no pacote da operadora.' : 'Convite recusado.');
    await carregar();
    if (!error && aceitar) await recarregar();
  };
  const cancelar = async (id: string) => { await supabase.rpc('cancelar_pacote', { p_id: id }); await carregar(); };
  return (
    <section className="bloco">
      <h3 className="secao-titulo">📨 Operadoras de cabo</h3>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}
      <div className="licencas">
        {lista.map((p) => (
          <div key={p.id} className="licenca">
            <strong>🛰️ {p.nome || 'Operadora'}</strong>
            <small>{p.de === 'rede' ? 'convidou seu canal para o pacote' : 'proposta enviada por você · aguardando resposta'}</small>
            {p.de === 'rede' ? (
              <div className="botoes-linha">
                <button className="botao botao--principal" onClick={() => responder(p.id, true)}>Aceitar</button>
                <button className="botao botao--fantasma" onClick={() => responder(p.id, false)}>Recusar</button>
              </div>
            ) : <button className="botao botao--fantasma" onClick={() => cancelar(p.id)}>Cancelar</button>}
          </div>
        ))}
      </div>
    </section>
  );
}
