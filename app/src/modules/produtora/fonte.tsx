// "Fonte" de dados da Produtora: a mesma tela funciona no single (save local/nuvem) e no multi (servidor).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { useAuth } from '../../services/auth';
import { supabase, traduzirErro } from '../../services/supabase';
import { avaliar, novaProducao, type Producao } from '../../jogo/producao';
import { porId } from '../../jogo/talentos';
import type { GeneroId } from '../../jogo/tipos';
import { jogadorDe } from '../../jogo/motor';
import { criarNoEstudio, excluirDoEstudio, lancarNaEmissora, pilotoNoEstudio, salvarNoEstudio } from '../../jogo/estudio';
import {
  aceitarOfertaProducao, criarProducao, excluirProducao, fundarProdutora, oferecerProducao, produzirPiloto, recusarOfertaProducao, salvarProducao,
} from '../../jogo/produtoraSingle';

export interface ProdutoraInfo { nome: string; cor: string; logo?: string; caixa: number; prestigio: number }
export interface Oferta { id: string; producaoId: string; titulo: string; comprador: string; valorEpisodio: number; episodios: number; expira?: string }

export interface Fonte {
  modo: 'single' | 'multi' | 'estudio';
  /** talentos do elenco fixo (estúdio da emissora): não cobram cachê */
  contratados?: string[];
  carregando: boolean;
  produtora: ProdutoraInfo | null;
  producoes: Producao[];
  ofertas: Oferta[];
  fundar: (cfg: { nome: string; cor: string; logo?: string; regiao: string }) => Promise<string | null>;
  criar: (genero: GeneroId) => Promise<{ id?: string; erro?: string }>;
  salvar: (p: Producao) => Promise<string | null>;
  excluir: (id: string) => Promise<string | null>;
  produzirPiloto: (id: string) => Promise<string | null>;
  oferecer: (id: string) => Promise<string | null>;
  aceitar: (ofertaId: string) => Promise<string | null>;
  recusar: (ofertaId: string) => Promise<string | null>;
  recarregar: () => void;
}

const Ctx = createContext<Fonte | null>(null);
export const useFonte = () => {
  const f = useContext(Ctx);
  if (!f) throw new Error('useFonte fora do FonteProvider');
  return f;
};

// ---------- single ----------
function useFonteSingle(): Fonte {
  const { estado, agir, pronto, substituir } = useJogo();
  const e = estado;
  const ofertas: Oferta[] = (e?.ofertasProd || []).map((o) => {
    const p = e?.producoes?.find((x) => x.id === o.producaoId);
    return { id: o.id, producaoId: o.producaoId, titulo: p?.titulo || '', comprador: o.canalNome, valorEpisodio: o.valorEpisodio, episodios: p?.episodios || 1 };
  });
  const rodar = async (fn: Parameters<typeof agir>[0]) => agir(fn);
  return {
    modo: 'single',
    carregando: !pronto,
    produtora: e?.produtora || null,
    producoes: e?.producoes || [],
    ofertas,
    fundar: async (cfg) => { substituir(fundarProdutora(e ? structuredClone(e) : null, cfg)); return null; },
    criar: async (genero) => {
      let id: string | undefined;
      const erro = agir((x) => { id = criarProducao(x, genero); });
      return erro ? { erro } : { id };
    },
    salvar: (p) => rodar((x) => salvarProducao(x, p)),
    excluir: (id) => rodar((x) => excluirProducao(x, id)),
    produzirPiloto: (id) => rodar((x) => produzirPiloto(x, id)),
    oferecer: (id) => rodar((x) => oferecerProducao(x, id)),
    aceitar: (id) => rodar((x) => aceitarOfertaProducao(x, id)),
    recusar: (id) => rodar((x) => { recusarOfertaProducao(x, id); }),
    recarregar: () => {},
  };
}

// ---------- estúdio da emissora (CEO da Rede) ----------
function useFonteEstudio(): Fonte {
  const { estado, agir, pronto } = useJogo();
  const eu = estado?.canais.some((c) => c.jogador) ? jogadorDe(estado) : null;
  const rodar = async (fn: Parameters<typeof agir>[0]) => agir(fn);
  return {
    modo: 'estudio',
    carregando: !pronto,
    produtora: eu ? { nome: eu.nome, cor: eu.cor, logo: eu.logo, caixa: eu.caixa, prestigio: eu.prestigio } : null,
    producoes: estado?.estudio || [],
    contratados: (eu?.contratados || []).map((k) => k.talento),
    ofertas: [],
    fundar: async () => 'Funde sua emissora primeiro.',
    criar: async (genero) => {
      let id: string | undefined;
      const erro = agir((x) => { id = criarNoEstudio(x, genero); });
      return erro ? { erro } : { id };
    },
    salvar: (p) => rodar((x) => salvarNoEstudio(x, p)),
    excluir: (id) => rodar((x) => excluirDoEstudio(x, id)),
    produzirPiloto: (id) => rodar((x) => pilotoNoEstudio(x, id)),
    oferecer: (id) => rodar((x) => lancarNaEmissora(x, id)),
    aceitar: async () => null,
    recusar: async () => null,
    recarregar: () => {},
  };
}

// ---------- multi ----------
interface LinhaProducao {
  id: string; titulo: string; genero: GeneroId; status: Producao['status']; qualidade: number | null; custo_episodio: number | null;
  episodios: number; duracao: number; dados: Partial<Producao>; imagem: string | null; valor_episodio: number | null; criado_em: string;
  comprador_emissora?: { nome: string } | null;
}

function deLinha(l: LinhaProducao): Producao {
  const base = novaProducao(l.id, l.genero);
  return {
    ...base, ...l.dados, id: l.id, titulo: l.titulo, genero: l.genero, status: l.status, qualidade: l.qualidade ?? undefined,
    custoEpisodio: l.custo_episodio ?? undefined, episodios: l.episodios, duracao: l.duracao, imagem: l.imagem || undefined,
    valorEpisodio: l.valor_episodio ?? undefined, comprador: l.comprador_emissora?.nome, criadoEm: new Date(l.criado_em).getTime(),
  };
}

function paraLinha(p: Producao) {
  const { id: _id, titulo, genero, status: _s, qualidade: _q, custoEpisodio: _c, episodios, duracao, imagem, comprador: _co, valorEpisodio: _v, programaId: _pg, audiencia: _a, criadoEm: _cr, ...resto } = p;
  void _id; void _s; void _q; void _c; void _co; void _v; void _pg; void _a; void _cr;
  const dados = {
    ...resto,
    personagens: p.personagens.map((c) => ({ ...c, cache: c.atorId ? porId(c.atorId)?.cache : undefined })),
    diretorCache: p.diretorId ? porId(p.diretorId)?.cache : undefined,
  };
  return { titulo, genero, episodios, duracao, imagem: imagem || null, dados, qualidade: avaliar(p).qualidade };
}

function useFonteMulti(): Fonte {
  const { perfil } = useAuth();
  const [carregando, setCarregando] = useState(true);
  const [produtora, setProdutora] = useState<ProdutoraInfo | null>(null);
  const [producoes, setProducoes] = useState<Producao[]>([]);
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  useEffect(() => {
    if (!perfil) return;
    let cancelado = false;
    (async () => {
      const { data: pr } = await supabase.from('produtoras').select('nome, cor, logo, caixa, prestigio').eq('dono', perfil.id).maybeSingle();
      const { data: linhas } = await supabase.from('producoes')
        .select('id, titulo, genero, status, qualidade, custo_episodio, episodios, duracao, dados, imagem, valor_episodio, criado_em, comprador_emissora:emissoras!producoes_comprador_fkey(nome)')
        .eq('dono', perfil.id).order('criado_em', { ascending: false });
      const ids = (linhas || []).map((l) => l.id);
      let ofs: Oferta[] = [];
      if (ids.length) {
        const { data: props } = await supabase.from('propostas').select('id, producao_id, valor_episodio, episodios, emissora:emissoras(nome)').in('producao_id', ids).eq('status', 'pendente');
        ofs = (props || []).map((x: { id: string; producao_id: string; valor_episodio: number; episodios: number; emissora: { nome: string } | { nome: string }[] | null }) => ({
          id: x.id, producaoId: x.producao_id, valorEpisodio: Number(x.valor_episodio), episodios: x.episodios,
          titulo: (linhas || []).find((l) => l.id === x.producao_id)?.titulo || '',
          comprador: (Array.isArray(x.emissora) ? x.emissora[0]?.nome : x.emissora?.nome) || 'Emissora',
        }));
      }
      if (cancelado) return;
      setProdutora(pr ? { ...pr, caixa: Number(pr.caixa), logo: pr.logo || undefined } as ProdutoraInfo : null);
      setProducoes(((linhas || []) as unknown as LinhaProducao[]).map(deLinha));
      setOfertas(ofs);
      setCarregando(false);
    })();
    const id = window.setInterval(recarregar, 20000);
    return () => { cancelado = true; window.clearInterval(id); };
  }, [perfil, versao, recarregar]);

  const rpc = async (nome: string, args: Record<string, unknown>) => {
    const { error } = await supabase.rpc(nome, args);
    if (error) return traduzirErro(/produtoras|producoes|propostas|Could not find/i.test(error.message) && /does not exist|Could not find/i.test(error.message) ? 'O servidor ainda não tem a Produtora. Rode o script 004_produtoras.sql no Supabase.' : error.message);
    recarregar();
    return null;
  };

  return {
    modo: 'multi', carregando, produtora, producoes, ofertas, recarregar,
    fundar: (cfg) => rpc('fundar_produtora', { p_nome: cfg.nome, p_cor: cfg.cor, p_logo: cfg.logo || null }),
    criar: async (genero) => {
      const p = novaProducao('novo', genero);
      const { data, error } = await supabase.from('producoes').insert(paraLinha(p)).select('id').single();
      if (error) return { erro: traduzirErro(error.message) };
      recarregar();
      return { id: data.id as string };
    },
    salvar: async (p) => {
      const { error } = await supabase.from('producoes').update({ ...paraLinha(p), atualizado_em: new Date().toISOString() }).eq('id', p.id);
      if (error) return traduzirErro(error.message);
      setProducoes((lista) => lista.map((x) => (x.id === p.id ? p : x)));
      return null;
    },
    excluir: async (id) => {
      const { error } = await supabase.from('producoes').delete().eq('id', id);
      if (error) return traduzirErro(error.message);
      recarregar();
      return null;
    },
    produzirPiloto: (id) => rpc('produzir_piloto', { p_id: id }),
    oferecer: (id) => rpc('oferecer_producao', { p_id: id }),
    aceitar: (id) => rpc('aceitar_proposta', { p_id: id }),
    recusar: (id) => rpc('responder_proposta', { p_id: id, p_acao: 'recusar' }),
  };
}

export function FonteProvider({ modo, children }: { modo: 'single' | 'multi' | 'estudio'; children: ReactNode }) {
  if (modo === 'estudio') return <FonteEstudio>{children}</FonteEstudio>;
  return modo === 'multi' ? <FonteMulti>{children}</FonteMulti> : <FonteSingle>{children}</FonteSingle>;
}
function FonteEstudio({ children }: { children: ReactNode }) {
  const f = useFonteEstudio();
  return <Ctx.Provider value={f}>{children}</Ctx.Provider>;
}
function FonteSingle({ children }: { children: ReactNode }) {
  const f = useFonteSingle();
  return <Ctx.Provider value={f}>{children}</Ctx.Provider>;
}
function FonteMulti({ children }: { children: ReactNode }) {
  const f = useFonteMulti();
  const valor = useMemo(() => f, [f]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
