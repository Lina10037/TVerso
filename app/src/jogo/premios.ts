// Tapete Vermelho: premiação mensal do TVerso.
// Durante o mês o jogo soma a audiência de cada programa e emissora. Na virada do mês acontece a cerimônia:
// indicados e vencedores por categoria. Os troféus ficam no perfil do jogador e no perfil dos talentos.
import { GENEROS } from './dados';
import { porId, talento, CATEGORIAS, type CategoriaTalento, type Talento } from './talentos';
import type { Canal, Estado, GeneroId, Programa } from './tipos';

export interface Indicado {
  tipo: 'programa' | 'talento' | 'emissora';
  id: string; // id do programa, talento ou canal
  nome: string;
  detalhe: string; // ex.: "por Destino de Verão · Rede Aurora"
  canal: string; // id do canal
  canalNome: string;
  doJogador: boolean; // emissora do jogador ou produção da produtora do jogador
  nota: number;
}
export interface Categoria { id: string; nome: string; emoji: string; indicados: Indicado[]; vencedor: Indicado }
export interface Cerimonia { mes: string; titulo: string; dia: number; categorias: Categoria[] }
export interface MesCorrente {
  id: string; // AAAA-MM
  prog: Record<string, { soma: number; n: number; canal: string }>;
  can: Record<string, { soma: number; n: number }>;
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const mesDoDia = (dia: number) => {
  const d = new Date(dia * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
export const nomeDoMes = (mes: string) => { const [a, m] = mes.split('-'); return `${MESES[+m - 1]} de ${a}`; };

function semente(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Busca um talento fixo para o programa (sempre o mesmo para o mesmo programa). */
function sorteado(p: Programa, cat: CategoriaTalento, papel: string, genero?: 'f' | 'm'): Talento {
  const total = CATEGORIAS[cat].total;
  let s = semente(`${p.id}:${p.titulo}:${papel}`);
  for (let i = 0; i < 40; i++) {
    // programas melhores atraem gente mais famosa: tenta algumas vezes e fica com o mais famoso compatível
    const t = talento(cat, s % total);
    if (!genero || t.genero === genero) return t;
    s = Math.imul(s ^ (s >>> 13), 2654435761) >>> 0;
  }
  return talento(cat, s % total);
}

export interface Elenco { atriz?: Talento; ator?: Talento; diretor?: Talento; roteirista?: Talento; apresentador?: Talento }

/** Elenco principal de um programa: o contratado pela produtora do jogador ou, nos outros, um fixo do banco de talentos. */
export function elencoDe(e: Estado, p: Programa): Elenco {
  const prod = p.producaoId ? [...(e.producoes || []), ...(e.estudio || [])].find((x) => x.id === p.producaoId) : undefined;
  if (prod) {
    const atores = prod.personagens.map((x) => (x.atorId ? porId(x.atorId) : null)).filter((x): x is Talento => !!x);
    return {
      atriz: atores.find((t) => t.genero === 'f'),
      ator: atores.find((t) => t.genero === 'm'),
      diretor: prod.diretorId ? porId(prod.diretorId) || undefined : undefined,
      roteirista: prod.roteiristaId ? porId(prod.roteiristaId) || undefined : undefined,
    };
  }
  const g = GENEROS[p.genero];
  if (g.formato === 'casa') return { apresentador: sorteado(p, 'apresentador', 'apresentador'), diretor: sorteado(p, 'diretor', 'diretor') };
  return {
    atriz: sorteado(p, 'ator', 'atriz', 'f'),
    ator: sorteado(p, 'ator', 'ator', 'm'),
    diretor: sorteado(p, 'diretor', 'diretor'),
    roteirista: sorteado(p, 'roteirista', 'roteirista'),
  };
}

/** Soma a audiência do minuto para o mês (chamado pelo motor a cada minuto). */
export function registrarMes(e: Estado, c: Canal, programaId: string | null, pontos: number) {
  const mes = mesDoDia(e.dia);
  if (!e.mes || e.mes.id !== mes) e.mes = { id: mes, prog: {}, can: {} };
  const k = (e.mes.can[c.id] ||= { soma: 0, n: 0 });
  k.soma += pontos; k.n++;
  if (programaId) {
    const x = (e.mes.prog[programaId] ||= { soma: 0, n: 0, canal: c.id });
    x.soma += pontos; x.n++; x.canal = c.id;
  }
}

const SERIES: GeneroId[] = ['policial', 'sitcom', 'ficcao', 'minisserie', 'reality', 'infantil', 'anime', 'teen', 'dorama', 'classico', 'pre_escolar', 'infantil_live'];
const FILMES: GeneroId[] = ['acao', 'comedia', 'drama', 'terror', 'documentario', 'animacao', 'romance', 'suspense'];
const ENTRETENIMENTO: GeneroId[] = ['auditorio', 'talkshow', 'humor', 'culinaria', 'esporte', 'game', 'variedades', 'revista', 'musical', 'bloco_infantil', 'educativo', 'religioso', 'rural', 'debate', 'luta'];

/** Cerimônia do mês que acabou. Devolve null se ninguém exibiu nada. */
export function cerimonia(e: Estado): Cerimonia | null {
  const mes = e.mes;
  if (!mes || !Object.keys(mes.prog).length) return null;
  const canal = (id: string) => e.canais.find((c) => c.id === id);
  const minhas = new Set([...(e.producoes || []), ...(e.estudio || [])].map((p) => p.id));
  const candidatos = Object.entries(mes.prog)
    .map(([id, x]) => ({ p: e.programas[id], c: canal(x.canal), media: x.soma / Math.max(1, x.n), minutos: x.n }))
    .filter((x): x is { p: Programa; c: Canal; media: number; minutos: number } => !!x.p && !!x.c && x.minutos >= 30);
  if (!candidatos.length) return null;
  const maxAud = Math.max(0.1, ...candidatos.map((x) => x.media));
  // nota: qualidade pesa mais que audiência, mais um pouco de sorte (o júri tem gosto próprio)
  const nota = (x: (typeof candidatos)[number]) => x.p.qualidade * 0.6 + (x.media / maxAud) * 40 * 0.9 + (semente(`${mes.id}${x.p.id}`) % 100) / 10;
  const doJogador = (x: { p: Programa; c: Canal }) => x.c.jogador || (!!x.p.producaoId && minhas.has(x.p.producaoId));

  const deProgramas = (id: string, nome: string, emoji: string, generos: GeneroId[] | null): Categoria | null => {
    const lista = candidatos.filter((x) => !generos || generos.includes(x.p.genero)).sort((a, b) => nota(b) - nota(a)).slice(0, 4);
    if (!lista.length) return null;
    const indicados: Indicado[] = lista.map((x) => ({
      tipo: 'programa', id: x.p.id, nome: x.p.titulo, detalhe: `${GENEROS[x.p.genero].emoji} ${GENEROS[x.p.genero].nome} · ${x.c.nome}`,
      canal: x.c.id, canalNome: x.c.nome, doJogador: doJogador(x), nota: Math.round(nota(x)),
    }));
    return { id, nome, emoji, indicados, vencedor: indicados[0] };
  };

  const deTalentos = (id: string, nome: string, emoji: string, papel: keyof Elenco, generos: GeneroId[] | null): Categoria | null => {
    const vistos = new Set<string>();
    const lista = candidatos
      .filter((x) => !generos || generos.includes(x.p.genero))
      .map((x) => ({ x, t: elencoDe(e, x.p)[papel] }))
      .filter((y): y is { x: (typeof candidatos)[number]; t: Talento } => !!y.t && !vistos.has(y.t.id) && !!vistos.add(y.t.id))
      .map((y) => ({ ...y, n: nota(y.x) * 0.7 + y.t.talento * 0.3 }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 4);
    if (!lista.length) return null;
    const indicados: Indicado[] = lista.map(({ x, t, n }) => ({
      tipo: 'talento', id: t.id, nome: t.nome, detalhe: `por "${x.p.titulo}" · ${x.c.nome}`,
      canal: x.c.id, canalNome: x.c.nome, doJogador: doJogador(x), nota: Math.round(n),
    }));
    return { id, nome, emoji, indicados, vencedor: indicados[0] };
  };

  const emissoras = Object.entries(mes.can)
    .map(([id, x]) => ({ c: canal(id), media: x.soma / Math.max(1, x.n) }))
    .filter((x): x is { c: Canal; media: number } => !!x.c && x.c.noAr)
    .sort((a, b) => b.media + b.c.prestigio / 50 - (a.media + a.c.prestigio / 50))
    .slice(0, 4);
  const catEmissora: Categoria | null = emissoras.length ? (() => {
    const indicados: Indicado[] = emissoras.map(({ c, media }) => ({
      tipo: 'emissora', id: c.id, nome: c.nome, detalhe: `média de ${media.toFixed(1)} pts no mês`, canal: c.id, canalNome: c.nome, doJogador: c.jogador, nota: Math.round(media * 10),
    }));
    return { id: 'emissora', nome: 'Emissora do Mês', emoji: '📡', indicados, vencedor: indicados[0] };
  })() : null;

  const dramaturgia: GeneroId[] = ['novela', 'drama', 'policial', 'minisserie', 'ficcao', 'terror', 'acao', 'comedia', 'sitcom', 'teen', 'dorama', 'romance', 'suspense'];
  const categorias = [
    deProgramas('novela', 'Melhor Novela', '💔', ['novela']),
    deProgramas('serie', 'Melhor Série', '🎞️', SERIES),
    deProgramas('filme', 'Melhor Filme Exibido', '🎬', FILMES),
    deProgramas('entretenimento', 'Melhor Programa de Entretenimento', '🎤', ENTRETENIMENTO),
    deProgramas('jornalismo', 'Melhor Telejornal', '🗞️', ['telejornal', 'policialesco']),
    deTalentos('atriz', 'Melhor Atriz', '👩‍🎤', 'atriz', dramaturgia),
    deTalentos('ator', 'Melhor Ator', '🧑‍🎤', 'ator', dramaturgia),
    deTalentos('direcao', 'Melhor Direção', '📣', 'diretor', null),
    deTalentos('roteiro', 'Melhor Roteiro', '✍️', 'roteirista', dramaturgia),
    deTalentos('apresentacao', 'Melhor Apresentador(a)', '🎙️', 'apresentador', null),
    catEmissora,
  ].filter((x): x is Categoria => !!x);

  return { mes: mes.id, titulo: `Tapete Vermelho · ${nomeDoMes(mes.id)}`, dia: e.dia, categorias };
}

/** Efeitos dos prêmios: prestígio para as emissoras vencedoras. */
export function aplicarPremios(e: Estado, cer: Cerimonia) {
  for (const cat of cer.categorias) {
    const c = e.canais.find((x) => x.id === cat.vencedor.canal);
    if (c) c.prestigio = Math.min(100, c.prestigio + (cat.id === 'emissora' ? 4 : 2));
    if (cat.vencedor.tipo === 'programa') {
      const p = e.programas[cat.vencedor.id];
      if (p) p.premios = (p.premios || 0) + 1;
    }
  }
}

/** Troféus de um talento em todas as cerimônias guardadas. */
export function trofeusDoTalento(e: Estado | null, id: string) {
  if (!e?.premios) return [];
  return e.premios.flatMap((cer) => cer.categorias.filter((c) => c.vencedor.tipo === 'talento' && c.vencedor.id === id).map((c) => ({ cer, cat: c })));
}

/** Troféus do jogador (emissora dele ou produções da produtora dele). */
export function trofeusDoJogador(e: Estado | null) {
  if (!e?.premios) return [];
  return e.premios.flatMap((cer) => cer.categorias.filter((c) => c.vencedor.doJogador).map((c) => ({ cer, cat: c })));
}

/** Indicações do jogador (para mostrar "indicado" mesmo sem ganhar). */
export function indicacoesDoJogador(e: Estado | null) {
  if (!e?.premios) return 0;
  return e.premios.reduce((t, cer) => t + cer.categorias.reduce((s, c) => s + c.indicados.filter((i) => i.doJogador).length, 0), 0);
}
