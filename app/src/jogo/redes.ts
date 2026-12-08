// Redes de distribuição: operadoras de TV a cabo e plataformas de streaming.
// Cada rede tem clientes, capacidade, saúde da rede, equipe (técnicos/atendentes ou engenheiros/suporte),
// chamados, avaliação com reclamações, pesquisa, expansão e eventos que derrubam o sinal de verdade.
// As emissoras a cabo dependem da rede da operadora onde estão: se a rede cai, o canal cai.
import { GENEROS, REGIOES, dinheiro, entre, sortear } from './dados';
import type { Canal, Estado, GeneroId } from './tipos';

export type TipoRede = 'cabo' | 'streaming';
export interface EventoRede { titulo: string; emoji: string; severidade: number; ate: number; inicio: number; emergencia?: boolean }
export interface Reclamacao { id: string; nome: string; nota: number; texto: string; dia: number }
export interface CanalPacote {
  id: string; nome: string; nicho: string; popularidade: number; custo: number; incluido: boolean; emissora?: string;
  /** gêneros que o canal passa (para a TV da operadora mostrar a programação) */
  generos?: GeneroId[];
  /** id no catálogo de canais (para não oferecer o mesmo canal duas vezes) */
  cat?: string;
}
export interface TituloCatalogo { id: string; titulo: string; genero: GeneroId; qualidade: number; ate: number; original?: boolean; views: number }

export interface Plano { id: string; nome: string; preco: number; adesao: number; desc: string; requer?: string; /** canais do pacote neste plano (vazio/indefinido = todos) */ canais?: string[]; criado?: boolean }
export interface Rede {
  id: string;
  tipo: TipoRede;
  /** rede de outro jogador (multiplayer): só os números publicados */
  remoto?: boolean;
  /** planos de assinatura (preço e quanto dos clientes escolhe cada um) */
  planos?: Plano[];
  /** campanha de marketing ativa */
  campanha?: { ate: number; forca: number; nome: string };
  /** minutos em falha nesta semana (o regulador multa acima de 6 h) */
  falhaSemana?: number;
  /** títulos mais vistos da semana (streaming) */
  top?: { titulo: string; views: number }[];
  /** negociações recusadas: id do canal → dia em que pode tentar de novo */
  recusas?: Record<string, number>;
  nome: string;
  cor: string;
  logo?: string;
  jogador?: boolean;
  clientes: number; // milhões
  capacidade: number; // milhões suportados
  qualidade: number; // saúde da rede 0–100
  cobertura: number; // cabo: fração da cidade com cabo passando
  preco: number; // mensalidade (R$)
  tecnicos: number; // cabo: técnicos de campo · streaming: engenheiros
  atendentes: number; // cabo: atendentes · streaming: suporte
  fila: number; // chamados abertos
  resolvidosSemana: number;
  chamadosSemana: number;
  avaliacao: number; // 1–5
  reclamacoes: Reclamacao[];
  evento?: EventoRede;
  pesquisas: string[];
  pesquisando?: { id: string; pontos: number };
  pacote: CanalPacote[]; // cabo
  catalogo: TituloCatalogo[]; // streaming
  caixa: number;
  fin: Record<string, number>;
  historico: { semana: number; clientes: number; avaliacao: number; resultado: number }[];
}

export const NOMES_EQUIPE: Record<TipoRede, { a: string; b: string; ia: string; ib: string }> = {
  cabo: { a: 'Técnicos de campo', b: 'Atendentes', ia: '🧰', ib: '🎧' },
  streaming: { a: 'Engenheiros', b: 'Suporte', ia: '🧑‍💻', ib: '💬' },
};
export const SALARIO: Record<TipoRede, [number, number]> = { cabo: [900, 600], streaming: [2500, 700] };
/** Clientes que cada pessoa da equipe dá conta (em milhões). */
const POR_PESSOA: Record<TipoRede, [number, number]> = { cabo: [0.008, 0.005], streaming: [0.02, 0.006] };

export interface TecRede { id: string; nome: string; emoji: string; tipo: TipoRede | 'ambos'; desc: string; custo: number; pontos: number; requer: string[] }
export const TECS_REDE: TecRede[] = [
  { id: 'monitor', nome: 'Centro de monitoramento 24h', emoji: '🖥️', tipo: 'ambos', desc: 'Falhas são vistas na hora: eventos duram menos.', custo: 1_500_000, pontos: 80, requer: [] },
  { id: 'crm', nome: 'Sistema de atendimento (CRM)', emoji: '📇', tipo: 'ambos', desc: 'Cada atendente resolve 50% mais chamados.', custo: 1_200_000, pontos: 70, requer: [] },
  { id: 'chatbot', nome: 'Atendimento automático', emoji: '🤖', tipo: 'ambos', desc: 'Parte dos chamados se resolve sozinha.', custo: 2_500_000, pontos: 140, requer: ['crm'] },
  { id: 'fibra', nome: 'Fibra óptica', emoji: '🧵', tipo: 'cabo', desc: 'Rede mais estável e com mais capacidade.', custo: 6_000_000, pontos: 220, requer: [] },
  { id: 'docsis', nome: 'DOCSIS 3.1', emoji: '📶', tipo: 'cabo', desc: 'Mais canais em HD na mesma rede.', custo: 3_500_000, pontos: 160, requer: [] },
  { id: 'redundancia', nome: 'Rede redundante', emoji: '🔁', tipo: 'cabo', desc: 'Se um cabo rompe, o sinal desvia: eventos 60% mais fracos.', custo: 8_000_000, pontos: 300, requer: ['fibra', 'monitor'] },
  { id: 'decoder4k', nome: 'Decodificador 4K', emoji: '📦', tipo: 'cabo', desc: 'Clientes pagam mais e reclamam menos.', custo: 4_500_000, pontos: 200, requer: ['docsis'] },
  { id: 'cdn', nome: 'CDN própria', emoji: '🌐', tipo: 'streaming', desc: 'Vídeo mais perto do cliente: menos travamentos.', custo: 5_000_000, pontos: 200, requer: [] },
  { id: 'recomendacao', nome: 'Algoritmo de recomendação', emoji: '🧠', tipo: 'streaming', desc: 'Cada título do catálogo rende mais assinantes.', custo: 4_000_000, pontos: 180, requer: [] },
  { id: 'stream4k', nome: 'Streaming 4K HDR', emoji: '🎞️', tipo: 'streaming', desc: 'Plano premium: mensalidade maior sem perder clientes.', custo: 5_500_000, pontos: 220, requer: ['cdn'] },
  { id: 'offline', nome: 'Download para ver offline', emoji: '⬇️', tipo: 'streaming', desc: 'Clientes cancelam menos.', custo: 2_500_000, pontos: 120, requer: [] },
  { id: 'nuvem', nome: 'Servidores na nuvem elástica', emoji: '☁️', tipo: 'streaming', desc: 'Picos de acesso não derrubam a plataforma.', custo: 7_000_000, pontos: 280, requer: ['cdn', 'monitor'] },
];
export const TEC_REDE = Object.fromEntries(TECS_REDE.map((t) => [t.id, t]));

const mil = (v: number) => Math.round(v / 1000) * 1000;
const tem = (r: Rede, id: string) => r.pesquisas.includes(id);
const agoraAbs = (e: Estado) => e.dia * 1440 + e.minuto;
const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Canais que as operadoras podem levar para o pacote: [id, nome, nicho, popularidade, gêneros, aceita várias operadoras] */
export const CATALOGO_CANAIS: { id: string; nome: string; nicho: string; pop: number; generos: GeneroId[]; multi: boolean }[] = ([
  ['kids', 'Kids TV', 'Infantil', 70, ['infantil', 'animacao', 'bloco_infantil'], true],
  ['toon', 'Toon Mania', 'Infantil', 62, ['animacao', 'anime', 'infantil'], false],
  ['baby', 'Baby Club', 'Infantil', 45, ['pre_escolar', 'educativo'], true],
  ['espmax', 'Esporte Max', 'Esporte', 85, ['esporte', 'luta'], false],
  ['espmais', 'Esporte+ 2', 'Esporte', 64, ['esporte'], true],
  ['luta', 'Fight Channel', 'Esporte', 40, ['luta'], true],
  ['news', 'Notícias 24h', 'Jornalismo', 60, ['telejornal', 'debate'], true],
  ['newsglobo', 'Mundo News', 'Jornalismo', 52, ['telejornal', 'documentario'], true],
  ['cine', 'Cine Prime', 'Filmes', 80, ['acao', 'drama', 'comedia', 'suspense'], false],
  ['cinecult', 'Cine Cult', 'Filmes', 48, ['drama', 'classico', 'romance'], true],
  ['terror', 'Canal do Medo', 'Filmes', 42, ['terror', 'suspense'], true],
  ['series', 'Série+', 'Séries', 72, ['drama', 'policial', 'ficcao', 'sitcom'], false],
  ['comedy', 'Comedy Club', 'Séries', 55, ['sitcom', 'comedia', 'humor'], true],
  ['dorama', 'Dorama Hits', 'Séries', 44, ['dorama', 'romance'], true],
  ['anime', 'Anime Zone', 'Anime', 58, ['anime'], true],
  ['retro', 'Retrô TV', 'Nostalgia', 45, ['classico', 'novela', 'sitcom'], true],
  ['novelas', 'Canal Novelas', 'Novelas', 57, ['novela'], true],
  ['teen', 'Teen Hits', 'Música', 55, ['musical', 'teen'], true],
  ['show', 'Show Brasil', 'Música', 38, ['musical', 'auditorio'], true],
  ['disc', 'Descobrir Brasil', 'Documentários', 58, ['documentario'], true],
  ['natureza', 'Planeta Vivo', 'Documentários', 46, ['documentario', 'educativo'], true],
  ['cozinha', 'Cozinha & Cia', 'Culinária', 40, ['culinaria', 'reality'], true],
  ['casa', 'Casa & Estilo', 'Variedades', 36, ['revista', 'variedades'], true],
  ['reality', 'Reality 24h', 'Reality', 50, ['reality', 'game'], true],
  ['fe', 'Fé TV', 'Religioso', 30, ['religioso'], true],
  ['campo', 'Canal do Campo', 'Rural', 28, ['rural'], true],
  ['games', 'Game TV', 'Games', 47, ['game', 'teen'], true],
] as [string, string, string, number, GeneroId[], boolean][]).map(([id, nome, nicho, pop, generos, multi]) => ({ id, nome, nicho, pop, generos, multi }));
export const NICHOS_CANAIS = [...new Set(CATALOGO_CANAIS.map((c) => c.nicho)), 'Emissoras'];
const custoPedido = (pop: number) => Math.round((1 + pop / 25) * 100) / 100;

export function novaRede(e: Estado, tipo: TipoRede, nome: string, cor: string, jogador = false): Rede {
  const pop = e.pop;
  // a rede do jogador começa do zero: sem clientes e sem canais, e vai construindo
  const clientes = jogador ? 0 : Math.round(pop * (tipo === 'cabo' ? 0.12 : 0.18) * 100) / 100;
  const pp = POR_PESSOA[tipo];
  const r: Rede = {
    id: `${tipo}${++e.seq}`, tipo, nome, cor, jogador, clientes, capacidade: jogador ? Math.round(pop * 0.01 * 100) / 100 + 0.05 : Math.round(clientes * 1.3 * 100) / 100 + 0.05,
    qualidade: jogador ? 80 : entre(72, 92), cobertura: tipo === 'cabo' ? (jogador ? 0.25 : 0.55) : 1, preco: tipo === 'cabo' ? 119 : 34,
    tecnicos: jogador ? 5 : Math.round(clientes / pp[0]), atendentes: jogador ? 5 : Math.round(clientes / pp[1]), fila: 0, resolvidosSemana: 0, chamadosSemana: 0,
    avaliacao: jogador ? 3.8 : 3 + Math.random() * 1.4, reclamacoes: [], pesquisas: [], pacote: [], catalogo: [],
    caixa: jogador ? mil(25_000_000 * (pop / 13)) : 0, fin: {}, historico: [],
  };
  r.planos = jogador ? [planoNovo(tipo, 1)] : planosPadrao(tipo);
  if (tipo === 'cabo') {
    if (!jogador) {
      // operadoras da região já têm o pacote montado (os canais exclusivos ficam com uma só)
      const ja = new Set((e.redes || []).flatMap((x) => x.pacote.map((k) => k.cat)));
      r.pacote = CATALOGO_CANAIS.filter((c) => (c.multi || !ja.has(c.id)) && (semente(`${nome}:${c.id}`) % 10 < 7))
        .map((c) => ({ id: `cp-${c.id}`, cat: c.id, nome: c.nome, nicho: c.nicho, popularidade: c.pop, custo: custoPedido(c.pop), incluido: true, generos: c.generos }));
    }
  } else if (!jogador) {
    const generos = Object.keys(GENEROS).filter((g) => GENEROS[g as GeneroId].formato !== 'casa') as GeneroId[];
    const n = 40;
    for (let i = 0; i < n; i++) {
      const g = sortear(generos);
      r.catalogo.push({ id: `t${++e.seq}`, titulo: `${sortear(GENEROS[g].palavrasA)} ${sortear(GENEROS[g].palavrasB)}`, genero: g, qualidade: entre(30, 90), ate: e.dia + entre(60, 365), views: 0 });
    }
  }
  return r;
}

/** Garante as redes NPC da região (2 operadoras de cabo e 2 streamings). */
export function garantirRedes(e: Estado) {
  if (e.redes?.length) return e.redes;
  e.redes = [
    novaRede(e, 'cabo', 'NetMax Cabo', '#e5484d'),
    novaRede(e, 'cabo', 'ConectaTV', '#2f9e44'),
    novaRede(e, 'streaming', 'Streamflix', '#e50914'),
    novaRede(e, 'streaming', 'PlayBR', '#7c3aed'),
  ];
  return e.redes;
}

export function planosPadrao(tipo: TipoRede): Plano[] {
  return tipo === 'cabo'
    ? [
      { id: 'basico', nome: 'Básico', preco: 69, adesao: 0.45, desc: 'Canais abertos e alguns fechados.' },
      { id: 'familia', nome: 'Família', preco: 119, adesao: 0.4, desc: 'Pacote completo de canais.' },
      { id: 'premium', nome: 'Premium 4K', preco: 199, adesao: 0.15, desc: 'Tudo em 4K e canais de filmes e esporte.', requer: 'decoder4k' },
    ]
    : [
      { id: 'anuncios', nome: 'Com anúncios', preco: 19, adesao: 0.35, desc: 'Mais barato, com comerciais (renda extra de anúncios).' },
      { id: 'padrao', nome: 'Padrão', preco: 34, adesao: 0.5, desc: 'Sem anúncios, em HD, 2 telas.' },
      { id: 'premium', nome: 'Premium 4K', preco: 49, adesao: 0.15, desc: '4K HDR e 4 telas.', requer: 'stream4k' },
    ];
}
const REF_PLANO: Record<string, number> = { basico: 69, familia: 119, premium: 199, anuncios: 19, padrao: 34 };
export function planoNovo(tipo: TipoRede, n: number): Plano {
  return { id: `pl${n}-${Date.now() % 100000}`, nome: n === 1 ? 'Básico' : `Plano ${n}`, preco: tipo === 'cabo' ? 79 : 25, adesao: 1, desc: 'Plano criado por você.', canais: [], criado: true };
}
function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Canais do pacote que entram num plano. */
export const canaisDoPlano = (r: Rede, p: Plano) => r.pacote.filter((k) => k.incluido && (!p.canais || !p.canais.length || p.canais.includes(k.id)));
/** Recalcula quanto dos clientes escolhe cada plano (preço e tecnologia). */
export function atualizarAdesao(r: Rede) {
  if (!r.planos) r.planos = planosPadrao(r.tipo);
  const pesos = r.planos.map((p) => {
    if (p.criado) {
      // plano do jogador: vale pelo que tem dentro (canais no cabo; catálogo no streaming) contra o preço
      const valor = r.tipo === 'cabo'
        ? canaisDoPlano(r, p).reduce((t, k) => t + k.popularidade, 0) / 6 + 20
        : 20 + r.catalogo.length * 0.6;
      const tec = p.requer ? (r.pesquisas.includes(p.requer) ? 1.4 : 0.4) : 1;
      return r.tipo === 'cabo' && !canaisDoPlano(r, p).length ? 0.0001 : tec * Math.exp(-(p.preco / Math.max(10, valor) - 1) * 2.5);
    }
    const ref = p.id === 'premium' ? (r.tipo === 'cabo' ? 199 : 49) : REF_PLANO[p.id] || p.preco;
    const base = { basico: 1, familia: 0.9, premium: 0.35, anuncios: 0.8, padrao: 1 }[p.id] ?? 1;
    const tec = p.requer ? (r.pesquisas.includes(p.requer) ? 1.6 : 0.35) : 1;
    return base * tec * Math.exp(-(p.preco / ref - 1) * 3);
  });
  const soma = pesos.reduce((a, b) => a + b, 0) || 1;
  r.planos.forEach((p, i) => { p.adesao = Math.round((pesos[i] / soma) * 1000) / 1000; });
  r.preco = Math.round(r.planos.reduce((t, p) => t + p.preco * p.adesao, 0));
}

export const redePorId = (e: Estado, id?: string) => (id ? e.redes?.find((r) => r.id === id) : undefined);
export const minhaRede = (e: Estado | null) => e?.redes?.find((r) => r.jogador) || null;

/** Sinal que chega na casa do telespectador (0–100) e o motivo, para a TV mostrar. */
export function sinalDe(e: Estado, c: Canal, tipoTV: 'aberta' | 'cabo'): { pct: number; motivo: string } {
  if (!c.noAr) return { pct: 0, motivo: 'Fora do ar' };
  if (tipoTV === 'cabo') {
    const r = redePorId(e, c.operadora);
    if (!r) return { pct: c.contratoCabo || c.remoto ? 88 : 0, motivo: c.contratoCabo ? 'Operadora' : 'Sem operadora' };
    const ev = r.evento && r.evento.ate > agoraAbs(e) ? r.evento : null;
    const pct = Math.round(limitar(r.qualidade * (ev ? 1 - ev.severidade : 1), 0, 100));
    return { pct, motivo: ev ? `${ev.emoji} ${ev.titulo} na rede da ${r.nome}` : `Rede da ${r.nome}` };
  }
  if (!c.transmissor && !c.remoto && c.jogador) return { pct: 0, motivo: 'Sem transmissor' };
  const regiao = { mao: -8, sp: -4, rj: -2 }[e.regiao as 'mao' | 'sp' | 'rj'] || 0;
  const tec = c.jogador ? ['sin_digital', 'sin_repetidora', 'sin_hd', 'sin_satelite'].filter((x) => e.pesquisa?.feitas.includes(x)).length * 4 : 6;
  const chuva = e.evento && /chuva|temporal/i.test(e.evento.texto) ? -10 : 0;
  const pct = Math.round(limitar(38 + c.cobertura * 70 + tec + regiao + chuva + (c.transmissor === 'digital' ? 6 : c.transmissor === 'basico' ? -6 : 0), 0, 100));
  return { pct, motivo: `Antena · cobertura ${Math.round(c.cobertura * 100)}%${chuva ? ' · chuva atrapalha' : ''}` };
}

/** Fração do público de cabo que recebe o canal agora (falhas na operadora derrubam). */
export function fatorRede(e: Estado, c: Canal) {
  const r = redePorId(e, c.operadora);
  if (!r) return 1;
  const ev = r.evento && r.evento.ate > agoraAbs(e) ? r.evento : null;
  return limitar((0.6 + r.qualidade / 250) * (ev ? 1 - ev.severidade : 1), 0, 1);
}

// ---------- eventos ----------
const EVENTOS_CABO: [string, string, number, number, number][] = [
  ['Rompimento de fibra', '✂️', 0.85, 90, 300], ['Tempestade derrubou postes', '⛈️', 0.5, 60, 240], ['Falha no headend', '🔥', 1, 40, 150],
  ['Furto de cabos', '🦹', 0.6, 90, 240], ['Queda de energia na central', '🔌', 0.9, 30, 120], ['Obra cortou a rede', '🚧', 0.45, 60, 200],
];
const EVENTOS_STREAM: [string, string, number, number, number][] = [
  ['Pico de acesso derrubou servidores', '📈', 0.6, 20, 90], ['Ataque hacker', '🛡️', 0.8, 40, 180], ['Falha no data center', '🔥', 1, 30, 120], ['Atualização com bug no app', '🐞', 0.4, 60, 240],
];

const NOMES = ['Ana', 'Beto', 'Carla', 'Dona Lurdes', 'Edu', 'Fernanda', 'Gil', 'Helena', 'Igor', 'Júlia', 'Kleber', 'Lia', 'Marcos', 'Neide', 'Otávio', 'Paula', 'Rui', 'Sandra', 'Tião', 'Vera'];
function reclamar(e: Estado, r: Rede, nota: number, texto: string) {
  r.reclamacoes.unshift({ id: `rc${++e.seq}`, nome: `${sortear(NOMES)} ${String.fromCharCode(65 + entre(0, 25))}.`, nota, texto, dia: e.dia });
  if (r.reclamacoes.length > 40) r.reclamacoes.length = 40;
}

// ---------- hora a hora ----------
export function passoRedes(e: Estado, noticiar: (e: Estado, t: string, tipo?: 'bom' | 'ruim' | 'info') => void) {
  garantirRedes(e);
  const agora = agoraAbs(e);
  for (const r of e.redes!) {
    if (r.remoto) continue;
    const pp = POR_PESSOA[r.tipo];
    const cabo = r.tipo === 'cabo';
    // evento acabou?
    if (r.evento && r.evento.ate <= agora) {
      if (r.jogador || e.canais.some((c) => c.jogador && c.operadora === r.id)) noticiar(e, `✅ ${r.nome}: ${r.evento.titulo.toLowerCase()} resolvido. Sinal normalizado.`, 'bom');
      r.evento = undefined;
    }
    // novo evento
    if (!r.evento && Math.random() < (cabo ? 0.025 : 0.02) * (1.4 - r.qualidade / 100) * (tem(r, 'nuvem') ? 0.5 : 1)) {
      const [titulo, emoji, sev, a, b] = sortear(cabo ? EVENTOS_CABO : EVENTOS_STREAM);
      const ideal = r.clientes / pp[0];
      const rapidez = limitar(r.tecnicos / Math.max(1, ideal), 0.3, 1.5) * (tem(r, 'monitor') ? 1.4 : 1);
      const dur = Math.round(entre(a, b) / rapidez);
      r.evento = { titulo, emoji, severidade: Math.round(sev * (tem(r, 'redundancia') ? 0.4 : 1) * 100) / 100, inicio: agora, ate: agora + dur };
      const afetadas = e.canais.filter((c) => c.operadora === r.id && c.noAr);
      if (r.jogador) noticiar(e, `🚨 ${emoji} ${titulo} na sua rede! Previsão: ${Math.round(dur / 60 * 10) / 10} h. Mande a equipe de emergência.`, 'ruim');
      else if (afetadas.some((c) => c.jogador)) noticiar(e, `🚨 ${emoji} ${titulo} na ${r.nome}: seu canal está fora do ar para os assinantes dela.`, 'ruim');
      reclamar(e, r, 1, `${emoji} ${cabo ? 'Sem sinal' : 'Não carrega nada'} desde ${String(e.hora).padStart(2, '0')}h. ${titulo}?!`);
    }
    // chamados
    const ev = r.evento && r.evento.ate > agora ? r.evento : null;
    if (ev) r.falhaSemana = (r.falhaSemana || 0) + 60 * ev.severidade;
    const novos = r.clientes * 1e6 * (cabo ? 0.00002 : 0.000014) * (1.6 - r.qualidade / 100) * (ev ? 1 + ev.severidade * 4 : 1) * (tem(r, 'decoder4k') ? 0.85 : 1);
    const auto = tem(r, 'chatbot') ? 0.3 : 0;
    const capac = (r.tecnicos * 0.12 + r.atendentes * 0.08 * (tem(r, 'crm') ? 1.5 : 1)) * (cabo ? 1 : 1.2);
    r.fila = Math.max(0, r.fila + novos * (1 - auto) - capac);
    r.chamadosSemana += Math.round(novos);
    r.resolvidosSemana += Math.round(Math.min(capac, r.fila + novos));
    // saúde da rede: sobrecarga e falta de técnicos derrubam; manutenção recupera
    const carga = r.clientes / Math.max(0.01, r.capacidade);
    const manutencao = limitar(r.tecnicos / Math.max(1, r.clientes / pp[0]), 0, 1.5);
    r.qualidade = limitar(r.qualidade + (manutencao - 0.9) * 0.6 - Math.max(0, carga - 0.95) * 8 + (tem(r, 'fibra') || tem(r, 'cdn') ? 0.15 : 0), 20, 100);
    // avaliação
    const espera = r.fila / Math.max(1, novos * 4);
    const alvo = limitar(4.7 - espera * 0.9 - (100 - r.qualidade) / 35 - (ev ? ev.severidade * 1.2 : 0) - Math.max(0, r.preco / (cabo ? 119 : 34) - 1) * 1.5, 1, 5);
    r.avaliacao = Math.round((r.avaliacao + (alvo - r.avaliacao) * 0.08) * 100) / 100;
    if (Math.random() < 0.25) {
      if (alvo < 2.5) reclamar(e, r, entre(1, 2), sortear(cabo
        ? ['Técnico não apareceu na visita marcada.', 'Fiquei 40 minutos esperando no atendimento.', 'Canal travando o dia inteiro.', 'Cobraram a mais na fatura!', 'Já é a terceira vez que cai esse mês.']
        : ['O filme fica carregando…', 'App travou no meio da série.', 'Suporte não responde.', 'Catálogo fraco pelo preço.']));
      else if (alvo > 3.8) reclamar(e, r, entre(4, 5), sortear(cabo
        ? ['Instalação rápida, técnico educado. Nota 10!', 'Sinal perfeito, nem lembro que existe operadora.', 'Atendimento resolveu em 5 minutos.']
        : ['Catálogo excelente!', 'Nunca travou, imagem linda.', 'As recomendações acertam sempre.']));
      else reclamar(e, r, 3, sortear(['Ok, mas podia ser mais barato.', 'Funciona, às vezes oscila.', 'Atendimento mediano.']));
    }
  }
}

// ---------- semana ----------
export function semanaRedes(e: Estado, noticiar: (e: Estado, t: string, tipo?: 'bom' | 'ruim' | 'info') => void) {
  garantirRedes(e);
  const semana = Math.floor(e.dia / 7);
  for (const r of e.redes!) {
    if (r.remoto) continue;
    atualizarAdesao(r);
    const cabo = r.tipo === 'cabo';
    const atracao = cabo
      ? r.pacote.filter((x) => x.incluido).reduce((t, x) => t + x.popularidade, 0) / 400
      : (r.catalogo.filter((x) => x.ate >= e.dia).sort((a, b) => b.qualidade - a.qualidade).slice(0, 60).reduce((t, x) => t + x.qualidade, 0) / 2500) * (tem(r, 'recomendacao') ? 1.3 : 1);
    const precoBase = cabo ? 119 : 34;
    const premium = (cabo && tem(r, 'decoder4k')) || (!cabo && tem(r, 'stream4k')) ? 1.25 : 1;
    const elasticidade = Math.max(0.2, 1 - (r.preco / (precoBase * premium) - 1) * 1.2);
    const mercado = e.pop * (cabo ? 0.66 * r.cobertura : 0.6);
    const campanha = r.campanha && r.campanha.ate >= e.dia ? 1 + r.campanha.forca : 1;
    const entrada = Math.max(0, (mercado - r.clientes) * 0.02 * (r.avaliacao / 4) * Math.min(1.5, atracao) * elasticidade * campanha);
    const churn = r.clientes * limitar(0.012 + (3.4 - r.avaliacao) * 0.012, 0.003, 0.08) * (tem(r, 'offline') ? 0.8 : 1);
    // rede nova ganha os primeiros clientes devagar (boca a boca) se tiver algo para oferecer
    const semente0 = r.jogador && r.clientes < 0.02 && atracao > 0 ? 0.004 * (e.pop / 13) : 0;
    r.clientes = Math.round(limitar(r.clientes + entrada + semente0 - churn, r.jogador ? 0 : 0.01, Math.max(r.capacidade * 1.1, 0.02)) * 1000) / 1000;
    // dinheiro (só a rede do jogador tem caixa de verdade)
    const anunciosPlano = !cabo ? (r.planos?.find((p) => p.id === 'anuncios')?.adesao || 0) * r.clientes * 1e6 * 6 / 4.3 : 0;
    const receita = r.clientes * 1e6 * r.preco / 4.3 + anunciosPlano;
    // regulador: muitas horas de falha na semana dão multa
    let multa = 0;
    if ((r.falhaSemana || 0) > 360) {
      multa = mil(500_000 * (e.pop / 13) * Math.min(4, (r.falhaSemana || 0) / 360));
      if (r.jogador) noticiar(e, `⚖️ ${cabo ? 'A agência reguladora' : 'O Procon'} multou a ${r.nome} em ${dinheiro(multa)} por ${Math.round((r.falhaSemana || 0) / 60)} h de falhas na semana.`, 'ruim');
      r.avaliacao = Math.max(1, r.avaliacao - 0.2);
    }
    r.falhaSemana = 0;
    // streaming: top 10 da semana
    if (!cabo) {
      const vivos = r.catalogo.filter((x) => x.ate >= e.dia);
      for (const t of vivos) t.views = Math.round(r.clientes * 1e6 * (t.qualidade / 100) ** 2 * (t.original ? 0.6 : 0.3) * (0.6 + Math.random() * 0.8) / Math.max(10, vivos.length) * 4);
      r.top = [...vivos].sort((a, b) => b.views - a.views).slice(0, 10).map((t) => ({ titulo: t.titulo, views: t.views }));
      const vencendo = r.catalogo.filter((x) => !x.original && x.ate >= e.dia && x.ate - e.dia <= 7).length;
      if (r.jogador && vencendo) noticiar(e, `🎬 ${vencendo} título(s) saem do catálogo da ${r.nome} nos próximos 7 dias. Renove no Catálogo.`, 'info');
    }
    const custoConteudo = cabo
      ? r.clientes * 1e6 * r.pacote.filter((x) => x.incluido).reduce((t, x) => t + x.custo, 0) / 4.3
      : r.catalogo.length * 15_000;
    const infra = receita * 0.35;
    const salarios = r.tecnicos * SALARIO[r.tipo][0] + r.atendentes * SALARIO[r.tipo][1];
    const resultado = Math.round(receita - custoConteudo - infra - salarios - multa);
    if (r.jogador) {
      r.fin = { assinaturas: Math.round(receita - anunciosPlano), ...(anunciosPlano ? { anuncios: Math.round(anunciosPlano) } : {}), conteudo: -Math.round(custoConteudo), infraestrutura: -Math.round(infra), salarios: -Math.round(salarios), ...(multa ? { multas: -multa } : {}) };
      r.caixa += resultado;
      noticiar(e, `📊 ${r.nome}: semana com ${r.clientes.toFixed(2)} mi de clientes, avaliação ${r.avaliacao.toFixed(1)} ⭐ e resultado de ${dinheiro(resultado)}.`, resultado >= 0 ? 'bom' : 'ruim');
    }
    r.historico.push({ semana, clientes: r.clientes, avaliacao: r.avaliacao, resultado });
    if (r.historico.length > 20) r.historico.shift();
    r.chamadosSemana = 0;
    r.resolvidosSemana = 0;
    // NPC: ajusta equipe e capacidade sozinho
    if (!r.jogador) {
      const pp = POR_PESSOA[r.tipo];
      r.tecnicos = Math.round(r.clientes / pp[0] * (0.8 + Math.random() * 0.4));
      r.atendentes = Math.round(r.clientes / pp[1] * (0.8 + Math.random() * 0.4));
      if (r.clientes / r.capacidade > 0.9) r.capacidade = Math.round(r.capacidade * 1.15 * 100) / 100;
    }
    // canais insatisfeitos saem do pacote da operadora mal avaliada
    if (cabo && r.avaliacao < 2.6) {
      for (const k of r.pacote) {
        if (k.incluido && !k.emissora && Math.random() < 0.25) {
          k.incluido = false;
          if (r.jogador) noticiar(e, `📺 ${k.nome} desistiu do contrato com a ${r.nome} por causa da qualidade da rede.`, 'ruim');
        }
      }
    }
  }
}

// ---------- ações do jogador (dono da rede) ----------
export function fundarRede(e: Estado, tipo: TipoRede, nome: string, cor: string, logo?: string) {
  garantirRedes(e);
  e.redes = e.redes!.filter((r) => !r.jogador);
  const r = novaRede(e, tipo, nome, cor, true);
  r.logo = logo;
  e.redes.unshift(r);
  return r;
}

export function contratarEquipe(e: Estado, quem: 'tecnicos' | 'atendentes', delta: number): string | null {
  const r = minhaRede(e);
  if (!r) return 'Funde sua rede primeiro.';
  const novo = r[quem] + delta;
  if (novo < 0) return 'Ninguém para dispensar.';
  const custo = delta > 0 ? delta * 2000 : 0; // treinamento
  if (r.caixa < custo) return 'Caixa insuficiente.';
  r.caixa -= custo;
  r[quem] = novo;
  return null;
}

export const custoExpansaoRede = (e: Estado, r: Rede) => mil((r.tipo === 'cabo' ? 4_000_000 : 3_000_000) * (e.pop / 13) * (1 + r.capacidade / 3));
export function expandirRede(e: Estado, alvo: 'capacidade' | 'cobertura'): string | null {
  const r = minhaRede(e);
  if (!r) return 'Funde sua rede primeiro.';
  if (alvo === 'cobertura' && r.tipo !== 'cabo') return 'Streaming chega em todo lugar com internet.';
  if (alvo === 'cobertura' && r.cobertura >= 1) return 'A cidade inteira já tem seu cabo.';
  const custo = custoExpansaoRede(e, r);
  if (r.caixa < custo) return `Caixa insuficiente: ${dinheiro(custo)}.`;
  r.caixa -= custo;
  if (alvo === 'capacidade') r.capacidade = Math.round((r.capacidade * 1.25 + 0.05) * 100) / 100;
  else r.cobertura = Math.min(1, Math.round((r.cobertura + 0.1) * 100) / 100);
  return null;
}

export function mudarPrecoPlano(e: Estado, plano: string, preco: number): string | null {
  const r = minhaRede(e);
  if (!r) return 'Funde sua rede primeiro.';
  if (!r.planos) r.planos = planosPadrao(r.tipo);
  const p = r.planos.find((x) => x.id === plano);
  if (!p) return 'Plano não encontrado.';
  p.preco = limitar(Math.round(preco), r.tipo === 'cabo' ? 29 : 7, r.tipo === 'cabo' ? 499 : 129);
  atualizarAdesao(r);
  return null;
}

export const CAMPANHAS = [
  { id: 'redes', nome: 'Redes sociais', emoji: '📱', custo: 400_000, dias: 7, forca: 0.25 },
  { id: 'tv', nome: 'Comerciais na TV', emoji: '📺', custo: 1_500_000, dias: 10, forca: 0.6 },
  { id: 'promo', nome: 'Promoção 3 meses pela metade', emoji: '🏷️', custo: 3_000_000, dias: 14, forca: 1.1 },
];
export function lancarCampanha(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  const c = CAMPANHAS.find((x) => x.id === id);
  if (!r || !c) return 'Indisponível.';
  if (r.campanha && r.campanha.ate >= e.dia) return `Já há uma campanha no ar (${r.campanha.nome}).`;
  const custo = mil(c.custo * (e.pop / 13));
  if (r.caixa < custo) return `Caixa insuficiente: ${dinheiro(custo)}.`;
  r.caixa -= custo;
  r.campanha = { ate: e.dia + c.dias, forca: c.forca, nome: c.nome };
  return null;
}

export function renovarTitulo(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  const t = r?.catalogo.find((x) => x.id === id);
  if (!r || !t) return 'Título não encontrado.';
  const custo = mil(t.qualidade * t.qualidade * 120 * (e.pop / 13));
  if (r.caixa < custo) return `Caixa insuficiente: ${dinheiro(custo)}.`;
  r.caixa -= custo;
  t.ate = Math.max(t.ate, e.dia) + 90;
  return null;
}
export const custoRenovarTitulo = (e: Estado, t: TituloCatalogo) => mil(t.qualidade * t.qualidade * 120 * (e.pop / 13));

/** Streamings da região que querem comprar os direitos de um programa seu (migração para o streaming). */
export function ofertasStreaming(e: Estado, programaId: string) {
  const p = e.programas[programaId];
  if (!p) return [];
  return (e.redes || []).filter((r) => r.tipo === 'streaming' && !r.jogador && !r.catalogo.some((x) => x.titulo === p.titulo))
    .map((r) => ({ rede: r.id, nome: r.nome, cor: r.cor, valor: mil(p.qualidade * p.qualidade * 260 * (e.pop / 13) * (r.clientes / 2)), dias: 180 }));
}
export function venderParaStreaming(e: Estado, programaId: string, redeId: string, creditar: (valor: number) => void): string | null {
  const o = ofertasStreaming(e, programaId).find((x) => x.rede === redeId);
  const r = redePorId(e, redeId);
  const p = e.programas[programaId];
  if (!o || !r || !p) return 'Oferta indisponível.';
  r.catalogo.unshift({ id: `t${++e.seq}`, titulo: p.titulo, genero: p.genero, qualidade: p.qualidade, ate: e.dia + o.dias, views: 0 });
  creditar(o.valor);
  return null;
}

export function mudarPreco(e: Estado, preco: number): string | null {
  const r = minhaRede(e);
  if (!r) return 'Funde sua rede primeiro.';
  r.preco = limitar(Math.round(preco), r.tipo === 'cabo' ? 49 : 9, r.tipo === 'cabo' ? 399 : 99);
  return null;
}

/** Equipe de emergência: corta pela metade o tempo de um evento (custa caro). */
export function emergencia(e: Estado): string | null {
  const r = minhaRede(e);
  if (!r?.evento) return 'Nenhuma falha agora.';
  if (r.evento.emergencia) return 'A equipe de emergência já está lá.';
  const custo = mil(300_000 * (e.pop / 13));
  if (r.caixa < custo) return 'Caixa insuficiente.';
  r.caixa -= custo;
  const agora = agoraAbs(e);
  r.evento.ate = agora + Math.max(5, Math.round((r.evento.ate - agora) / 2));
  r.evento.emergencia = true;
  return null;
}

export function pesquisarRede(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  const t = TEC_REDE[id];
  if (!r || !t) return 'Indisponível.';
  if (tem(r, id)) return 'Já pesquisado.';
  if (r.pesquisando) return 'Já há uma pesquisa em andamento.';
  if (!t.requer.every((x) => tem(r, x))) return 'Pesquise os requisitos antes.';
  const custo = mil(t.custo * (e.pop / 13));
  if (r.caixa < custo) return `Caixa insuficiente: ${dinheiro(custo)}.`;
  r.caixa -= custo;
  r.pesquisando = { id, pontos: 0 };
  return null;
}

/** Pesquisa anda 1 ponto por hora para cada 10 engenheiros/técnicos (mínimo 2). */
export function passoPesquisaRede(e: Estado, noticiar: (e: Estado, t: string, tipo?: 'bom' | 'ruim' | 'info') => void) {
  const r = minhaRede(e);
  if (!r?.pesquisando) return;
  const t = TEC_REDE[r.pesquisando.id];
  r.pesquisando.pontos += Math.max(2, r.tecnicos / 10);
  if (r.pesquisando.pontos < t.pontos) return;
  r.pesquisas.push(t.id);
  r.pesquisando = undefined;
  if (t.id === 'fibra' || t.id === 'docsis') r.capacidade = Math.round(r.capacidade * 1.3 * 100) / 100;
  if (t.id === 'cdn' || t.id === 'fibra') r.qualidade = Math.min(100, r.qualidade + 8);
  noticiar(e, `🔬 ${r.nome} concluiu: ${t.emoji} ${t.nome}.`, 'bom');
}

// ---------- pacote: negociar canais ----------
export interface CanalDisponivel { id: string; nome: string; nicho: string; pop: number; pedido: number; generos: GeneroId[]; emissora?: string; motivo?: string; multi: boolean }

/** Canais que a operadora pode tentar colocar no pacote (catálogo + emissoras da região). */
export function canaisDisponiveis(e: Estado, r: Rede): CanalDisponivel[] {
  const meus = new Set(r.pacote.map((k) => k.cat || k.emissora || k.id));
  const outras = (e.redes || []).filter((x) => x.tipo === 'cabo' && x.id !== r.id);
  const lista: CanalDisponivel[] = CATALOGO_CANAIS.filter((c) => !meus.has(c.id)).map((c) => {
    const dono = !c.multi ? outras.find((x) => x.pacote.some((k) => k.cat === c.id && k.incluido)) : undefined;
    return { id: c.id, nome: c.nome, nicho: c.nicho, pop: c.pop, pedido: custoPedido(c.pop), generos: c.generos, multi: c.multi, motivo: dono ? `Exclusivo da ${dono.nome}` : undefined };
  });
  for (const c of e.canais) {
    if (c.jogador || meus.has(c.id) || !c.noAr) continue;
    lista.push({ id: c.id, nome: c.nome, nicho: 'Emissoras', pop: Math.round(c.prestigio), pedido: 0, generos: [], emissora: c.id, multi: true, motivo: c.remoto ? undefined : undefined });
  }
  return lista;
}

/** Chance de o canal aceitar: rede boa, tecnologia, tamanho e o valor oferecido. */
export function chanceCanal(e: Estado, r: Rede, c: CanalDisponivel, valor: number) {
  const tamanho = Math.min(1, r.clientes / Math.max(0.05, e.pop * 0.08));
  const techs = r.pesquisas.length;
  const base = 0.15 + (r.avaliacao / 5) * 0.3 + (r.qualidade / 100) * 0.2 + Math.min(0.25, techs * 0.04) + tamanho * 0.2 - c.pop / 350;
  const preco = c.pedido ? Math.min(1.4, valor / c.pedido) : 1;
  return limitar(base * (preco < 0.7 ? 0.2 : preco), 0.03, 0.97);
}

/** Envia proposta para um canal entrar no pacote. A resposta sai na hora; recusas só aceitam nova proposta no dia seguinte. */
export function proporCanal(e: Estado, id: string, valor: number): string | null {
  const r = minhaRede(e);
  if (!r || r.tipo !== 'cabo') return 'Funde uma operadora de cabo primeiro.';
  const c = canaisDisponiveis(e, r).find((x) => x.id === id);
  if (!c) return 'Canal não disponível.';
  if (c.motivo) return `${c.nome}: ${c.motivo}.`;
  if ((r.recusas?.[id] || 0) > e.dia) return `${c.nome} já recusou hoje. Tente amanhã (ou melhore a rede).`;
  const chance = chanceCanal(e, r, c, valor);
  const sorte = (semente(`${r.id}:${id}:${e.dia}`) % 1000) / 1000;
  if (sorte > chance) {
    r.recusas = { ...(r.recusas || {}), [id]: e.dia + 1 };
    const porque = r.avaliacao < 3.2 ? 'a avaliação da sua rede está baixa' : r.clientes < e.pop * 0.02 ? 'sua rede ainda tem poucos clientes' : c.pedido && valor < c.pedido ? 'o valor oferecido ficou abaixo do pedido' : 'preferiram esperar sua rede crescer';
    return `❌ ${c.nome} recusou: ${porque}. Pesquise tecnologia, melhore a rede ou ofereça mais.`;
  }
  if (c.emissora) {
    const canal = e.canais.find((x) => x.id === c.emissora);
    r.pacote.push({ id: `em-${c.emissora}`, nome: c.nome, nicho: 'Emissora', popularidade: c.pop, custo: 0, incluido: true, emissora: c.emissora });
    if (canal && !canal.remoto) canal.operadora = canal.operadora || r.id;
  } else {
    r.pacote.push({ id: `cp-${c.id}`, cat: c.id, nome: c.nome, nicho: c.nicho, popularidade: c.pop, custo: Math.round(valor * 100) / 100, incluido: true, generos: c.generos });
  }
  return null;
}

export function removerCanal(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  if (!r) return 'Indisponível.';
  r.pacote = r.pacote.filter((k) => k.id !== id);
  for (const p of r.planos || []) if (p.canais) p.canais = p.canais.filter((x) => x !== id);
  return null;
}

// ---------- planos editáveis ----------
export function criarPlano(e: Estado): string | null {
  const r = minhaRede(e);
  if (!r) return 'Funde sua rede primeiro.';
  if (!r.planos) r.planos = [];
  if (r.planos.length >= 6) return 'No máximo 6 planos.';
  r.planos.push(planoNovo(r.tipo, r.planos.length + 1));
  atualizarAdesao(r);
  return null;
}
export function editarPlano(e: Estado, id: string, mud: { nome?: string; preco?: number; canais?: string[]; desc?: string }): string | null {
  const r = minhaRede(e);
  const p = r?.planos?.find((x) => x.id === id);
  if (!r || !p) return 'Plano não encontrado.';
  if (mud.nome !== undefined) p.nome = mud.nome.slice(0, 30) || p.nome;
  if (mud.desc !== undefined) p.desc = mud.desc.slice(0, 80);
  if (mud.preco !== undefined) p.preco = limitar(Math.round(mud.preco), r.tipo === 'cabo' ? 19 : 5, r.tipo === 'cabo' ? 599 : 149);
  if (mud.canais !== undefined) { p.canais = mud.canais; p.criado = true; }
  atualizarAdesao(r);
  return null;
}
export function excluirPlano(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  if (!r?.planos) return 'Indisponível.';
  if (r.planos.length <= 1) return 'Sua rede precisa de pelo menos um plano.';
  r.planos = r.planos.filter((x) => x.id !== id);
  atualizarAdesao(r);
  return null;
}

export function alternarCanal(e: Estado, id: string): string | null {
  const r = minhaRede(e);
  const k = r?.pacote.find((x) => x.id === id);
  if (!r || !k) return 'Canal não encontrado.';
  k.incluido = !k.incluido;
  return null;
}

/** Streaming: licencia um título do mercado para o catálogo (180 dias). */
export function licenciarParaCatalogo(e: Estado, programaId: string): string | null {
  const r = minhaRede(e);
  const p = e.programas[programaId];
  if (!r || r.tipo !== 'streaming' || !p) return 'Indisponível.';
  if (r.catalogo.some((x) => x.titulo === p.titulo)) return 'Esse título já está no catálogo.';
  const custo = mil(p.preco * 0.6);
  if (r.caixa < custo) return `Caixa insuficiente: ${dinheiro(custo)}.`;
  r.caixa -= custo;
  r.catalogo.unshift({ id: `t${++e.seq}`, titulo: p.titulo, genero: p.genero, qualidade: p.qualidade, ate: e.dia + 180, views: 0 });
  return null;
}

/** Streaming: produz um original (quanto maior o orçamento, melhor). */
export function produzirOriginal(e: Estado, genero: GeneroId, orcamento: number): string | null {
  const r = minhaRede(e);
  if (!r || r.tipo !== 'streaming') return 'Indisponível.';
  if (r.caixa < orcamento) return 'Caixa insuficiente.';
  r.caixa -= orcamento;
  const q = Math.round(limitar(30 + Math.log10(orcamento / 100_000 + 1) * 28 + entre(-10, 10) + (tem(r, 'stream4k') ? 5 : 0), 15, 98));
  const g = GENEROS[genero];
  r.catalogo.unshift({ id: `t${++e.seq}`, titulo: `${sortear(g.palavrasA)} ${sortear(g.palavrasB)}`, genero, qualidade: q, ate: e.dia + 3650, original: true, views: 0 });
  return null;
}

/** Emissora: escolhe (ou troca) a operadora de cabo. */
export function trocarOperadora(e: Estado, c: Canal, redeId: string): string | null {
  const r = redePorId(e, redeId);
  if (!r || r.tipo !== 'cabo') return 'Operadora não encontrada.';
  if (c.operadora === redeId) return null;
  const antiga = redePorId(e, c.operadora);
  if (antiga) antiga.pacote = antiga.pacote.filter((k) => k.emissora !== c.id);
  c.operadora = redeId;
  r.pacote.push({ id: `em-${c.id}`, nome: c.nome, nicho: 'Emissora', popularidade: Math.round(c.prestigio), custo: 0, incluido: true, emissora: c.id });
  return null;
}

export const nomeRegiao = (e: Estado) => REGIOES.find((r) => r.id === e.regiao)?.nome || '';
