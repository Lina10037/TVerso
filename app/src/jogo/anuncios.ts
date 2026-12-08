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
}

const PRODUTOS: [string, string][] = [
  ['🥤', 'Refrigerante gelado'], ['🏦', 'Conta digital sem tarifa'], ['🛍️', 'Liquidação de fim de semana'], ['🛒', 'Ofertas do mês'], ['🧼', 'Sabão que lava mais'],
  ['🚗', 'Carro zero com taxa zero'], ['🍕', 'Pizza em 30 minutos'], ['🧸', 'Boneco que fala'], ['🍺', 'Cerveja do verão'], ['🛡️', 'Seguro residencial'],
  ['📱', 'Plano 5G ilimitado'], ['🍫', 'Chocolate recheado'], ['💊', 'Vitaminas para a família'], ['👗', 'Coleção nova'], ['☕', 'Café torrado na hora'],
  ['🏠', 'Apartamento na planta'], ['📺', 'TV 8K em 12x'], ['🍪', 'Biscoito crocante'], ['✈️', 'Passagens em promoção'], ['🧴', 'Shampoo brilho intenso'],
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
export const ANUNCIO = Object.fromEntries(ANUNCIOS.map((a) => [a.id, a])) as Record<string, Anuncio>;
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
