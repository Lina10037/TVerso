// Catálogo de anúncios do TVerso. Cada anúncio tem duração real, receita e "atenção":
// anúncios que chamam atenção seguram o público; os chatos fazem o público trocar de canal.
import { ANUNCIANTES } from './dados';

export interface Anuncio {
  id: string;
  anunciante: string;
  produto: string;
  emoji: string;
  segundos: number;
  tipo: 'spot' | 'televenda';
  valor: number; // multiplicador de receita do spot (0,6 – 1,6)
  atencao: number; // quanto segura o público (0,5 – 1,15)
  fixo: number; // televenda: valor fixo por exibição (antes do fator da região)
  /** chamada de um programa da própria emissora (sem receita, atrai público para ele) */
  programa?: string;
}

const PRODUTOS: [string, string][] = [
  ['🥤', 'Refrigerante gelado'], ['🏦', 'Conta digital sem tarifa'], ['🛍️', 'Liquidação de fim de semana'], ['🛒', 'Ofertas do mês'], ['🧼', 'Sabão que lava mais'],
  ['🚗', 'Carro zero com taxa zero'], ['🍕', 'Pizza em 30 minutos'], ['🧸', 'Boneco que fala'], ['🍺', 'Cerveja do verão'], ['🛡️', 'Seguro residencial'],
  ['📱', 'Plano 5G ilimitado'], ['🍫', 'Chocolate recheado'], ['💊', 'Vitaminas para a família'], ['👗', 'Coleção nova'], ['☕', 'Café torrado na hora'],
  ['🏠', 'Apartamento na planta'], ['📺', 'TV 8K em 12x'], ['🍪', 'Biscoito crocante'], ['✈️', 'Passagens em promoção'], ['🧴', 'Shampoo brilho intenso'],
  ['🏍️', 'Moto 160cc em 48x'], ['🧳', 'Pacote Nordeste com tudo incluso'], ['🎮', 'Console novo na pré-venda'], ['🍔', 'Combo duplo por R$ 19,90'],
];

function semente(n: number) {
  let a = Math.imul(n, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DURACOES = [15, 30, 30, 30, 45, 60, 60, 90, 120];

function gerar(): Anuncio[] {
  const lista: Anuncio[] = [];
  ANUNCIANTES.forEach((anunciante, i) => {
    const [emoji, produto] = PRODUTOS[i % PRODUTOS.length];
    for (let k = 0; k < 2; k++) {
      const r = semente(i * 10 + k + 1);
      const segundos = DURACOES[Math.floor(r() * DURACOES.length)];
      // quem paga mais costuma ser mais insistente (menos atenção)
      const valor = Math.round((0.6 + r() * 1.0) * 100) / 100;
      const atencao = Math.round(Math.min(1.15, Math.max(0.5, 1.25 - valor * 0.35 + (r() - 0.5) * 0.3)) * 100) / 100;
      lista.push({ id: `a${i}-${k}`, anunciante, produto: k ? `${produto} (versão ${segundos}s)` : produto, emoji, segundos, tipo: 'spot', valor, atencao, fixo: 0 });
    }
  });
  // televendas (programas de anúncio longos, valor fixo — bons para a madrugada)
  [['📦', 'Shop Tudo', 'Televendas de utilidades', 10], ['💍', 'Joias Brilho', 'Joias em 10x', 15], ['🏋️', 'Fit em Casa', 'Aparelho de ginástica', 20], ['🍳', 'Panelas Pro', 'Jogo de panelas', 25], ['🛏️', 'Sono Bom', 'Colchão magnético', 30]]
    .forEach(([emoji, anunciante, produto, min], j) => {
      lista.push({ id: `t${j}`, anunciante: String(anunciante), produto: String(produto), emoji: String(emoji), segundos: Number(min) * 60, tipo: 'televenda', valor: 0, atencao: 0.6, fixo: Number(min) * 4000 });
    });
  return lista;
}

export const ANUNCIOS = gerar();
const BASE = Object.fromEntries(ANUNCIOS.map((a) => [a.id, a])) as Record<string, Anuncio>;
/** Chamada (propaganda) de um programa da emissora: id "ch:<programa>". */
export const idChamada = (programaId: string) => `ch:${programaId}`;
function chamada(id: string): Anuncio {
  return { id, anunciante: 'Chamada', produto: 'Não perca!', emoji: '📣', segundos: 30, tipo: 'spot', valor: 0, atencao: 1.05, fixo: 0, programa: id.slice(3) };
}
/** Catálogo (inclui chamadas, que são criadas na hora). */
export const ANUNCIO = new Proxy(BASE, {
  get: (t, k) => (typeof k === 'string' && k.startsWith('ch:') ? chamada(k) : t[k as string]),
}) as Record<string, Anuncio>;

// ---------- roteiro e figura dos comerciais ----------
type Categoria = 'carro' | 'moto' | 'banco' | 'comida' | 'bebida' | 'moda' | 'tecnologia' | 'viagem' | 'casa' | 'saude' | 'brinquedo' | 'limpeza' | 'televenda' | 'chamada';
const CATEGORIA: Record<string, Categoria> = {
  '🚗': 'carro', '🏍️': 'moto', '🏦': 'banco', '🛡️': 'banco', '🍕': 'comida', '🍪': 'comida', '🍫': 'comida', '🍔': 'comida', '🛒': 'comida', '☕': 'bebida', '🥤': 'bebida', '🍺': 'bebida',
  '👗': 'moda', '🛍️': 'moda', '🧴': 'moda', '📱': 'tecnologia', '📺': 'tecnologia', '🎮': 'tecnologia', '✈️': 'viagem', '🧳': 'viagem', '🏠': 'casa', '💊': 'saude', '🧸': 'brinquedo', '🧼': 'limpeza', '📣': 'chamada',
};
export const categoriaDo = (a: Anuncio): Categoria => (a.tipo === 'televenda' ? 'televenda' : CATEGORIA[a.emoji] || 'casa');
export const CENARIO_ANUNCIO: Record<Categoria, { cor: string; extras: string }> = {
  carro: { cor: '#2b4a7a', extras: '🛣️🏁✨' }, moto: { cor: '#7a2b2b', extras: '🛣️💨🔥' }, banco: { cor: '#1f5a4a', extras: '💳📈🔒' }, comida: { cor: '#8a4a1f', extras: '😋🔥🍟' },
  bebida: { cor: '#1f6a8a', extras: '🧊🎉☀️' }, moda: { cor: '#7a2b6a', extras: '✨👠💄' }, tecnologia: { cor: '#3a2f8a', extras: '⚡📶✨' }, viagem: { cor: '#1f7a8a', extras: '🏖️🌴☀️' },
  casa: { cor: '#5a4a2b', extras: '🔑🛋️🌳' }, saude: { cor: '#1f6a5a', extras: '💪❤️🌿' }, brinquedo: { cor: '#8a6a1f', extras: '🎈⭐🎁' }, limpeza: { cor: '#2b6a8a', extras: '🫧✨🧺' },
  televenda: { cor: '#6a1f5a', extras: '📞💳🎁' }, chamada: { cor: '#1f3a8a', extras: '📺⭐🔴' },
};
const SLOGANS: Record<Categoria, string[]> = {
  carro: ['Potência que te leva mais longe.', 'Taxa zero, só hoje!', 'Seu próximo carro está esperando.'],
  moto: ['Liberdade sobre duas rodas.', 'Econômica, rápida e sua em 48x.', 'Chegue antes do trânsito.'],
  banco: ['Sem tarifa, sem fila, sem complicação.', 'Seu dinheiro rendendo de verdade.', 'Proteja quem você ama.'],
  comida: ['Bateu a fome? A gente resolve.', 'Sabor que vicia!', 'Em 30 minutos na sua porta.'],
  bebida: ['Abre que a felicidade vem junto!', 'Gelada do jeito que você gosta.', 'O sabor do verão.'],
  moda: ['A coleção que todo mundo vai querer.', 'Brilho que não passa despercebido.', 'Liquidação imperdível!'],
  tecnologia: ['Rápido como você.', 'O futuro chegou em 12x.', 'Conectado o tempo todo.'],
  viagem: ['Suas férias começam agora.', 'O Nordeste está te chamando!', 'Passagem barata, memória para sempre.'],
  casa: ['O lar dos seus sonhos.', 'Entrada facilitada!', 'Mais conforto para a família.'],
  saude: ['Mais energia para o seu dia.', 'Cuide de você.', 'Saúde que cabe no bolso.'],
  brinquedo: ['A diversão que as crianças pedem!', 'O presente perfeito.', 'Ele fala, canta e brinca!'],
  limpeza: ['Limpeza que você vê.', 'Lava mais, gasta menos.', 'Cheirinho de roupa limpa.'],
  televenda: ['Ligue agora! As primeiras 100 ligações ganham brinde!', 'Mas não é só isso!', 'Em até 10x sem juros!'],
  chamada: ['Não perca, hoje!', 'É logo mais, aqui!', 'Você não vai acreditar no que vem aí!'],
};

export interface LinhaAnuncio { tipo: 'cena' | 'fala' | 'acao'; texto: string; quem?: string }
/** Roteiro do comercial (cena, locutor, cliente e chamada para comprar). */
export function roteiroDoAnuncio(a: Anuncio, tituloPrograma?: string): LinhaAnuncio[] {
  const cat = categoriaDo(a);
  const sl = SLOGANS[cat];
  const n = a.id.length + a.segundos;
  if (a.programa) {
    return [
      { tipo: 'cena', texto: `📣 CHAMADA · ${tituloPrograma || 'PROGRAMA'}` },
      { tipo: 'fala', quem: 'LOCUTOR', texto: `Hoje, ${tituloPrograma || 'o programa'}: ${sl[n % sl.length]}` },
      { tipo: 'fala', quem: 'LOCUTOR', texto: 'Fique ligado, é aqui!' },
    ];
  }
  return [
    { tipo: 'cena', texto: `🎬 COMERCIAL · ${a.anunciante.toUpperCase()}` },
    { tipo: 'fala', quem: 'LOCUTOR', texto: sl[n % sl.length] },
    { tipo: 'fala', quem: cat === 'brinquedo' ? 'CRIANÇA' : 'CLIENTE', texto: ['Eu comprei e amei!', 'Mudou a minha vida!', 'Não troco por nada!', 'Super recomendo!'][n % 4] },
    { tipo: 'fala', quem: 'LOCUTOR', texto: `${a.produto}. ${sl[(n + 1) % sl.length]} ${a.anunciante}!` },
  ];
}
export const SPOTS = ANUNCIOS.filter((a) => a.tipo === 'spot');
export const TELEVENDAS = ANUNCIOS.filter((a) => a.tipo === 'televenda');

export const segundosDe = (ids: string[]) => ids.reduce((t, id) => t + (ANUNCIO[id]?.segundos || 0), 0);
export const minutosDe = (ids: string[]) => Math.ceil(segundosDe(ids) / 60);
export const atencaoMedia = (ids: string[]) => {
  const v = ids.map((id) => ANUNCIO[id]).filter(Boolean);
  return v.length ? v.reduce((t, a) => t + a.atencao * a.segundos, 0) / v.reduce((t, a) => t + a.segundos, 0) : 1;
};

/** Escolhe bons anúncios para um intervalo (equilíbrio entre receita e atenção). */
export function melhoresAnuncios(qtd: number, deslocamento = 0): string[] {
  const ordem = [...SPOTS].sort((a, b) => b.valor * b.atencao - a.valor * a.atencao);
  const res: string[] = [];
  for (let i = 0; i < qtd; i++) res.push(ordem[(i + deslocamento) % Math.min(14, ordem.length)].id);
  return res;
}

export function segundosTexto(s: number) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}min${String(r).padStart(2, '0')}` : `${m} min`;
}

/** Enche um intervalo com anúncios até (no máximo) `segundos`, priorizando receita × atenção. */
export function preencherAnuncios(segundos: number, deslocamento = 0): string[] {
  const ordem = [...SPOTS].sort((a, b) => b.valor * b.atencao - a.valor * a.atencao).slice(0, 18);
  const res: string[] = [];
  let resta = segundos;
  let i = deslocamento;
  let tentativas = 0;
  while (resta >= 15 && tentativas < 60) {
    const a = ordem[i % ordem.length];
    i++;
    tentativas++;
    if (a.segundos <= resta) { res.push(a.id); resta -= a.segundos; tentativas = 0; }
  }
  return res;
}
