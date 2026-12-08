// Banco de talentos fictícios do TVerso.
// Cada talento é gerado a partir do seu número com um sorteio fixo (semente): todos os jogadores
// veem exatamente os mesmos talentos, sem precisar guardar nada no servidor.

export type CategoriaTalento = 'ator' | 'diretor' | 'roteirista' | 'produtor' | 'apresentador' | 'jurado';
export type Especialidade = 'drama' | 'comedia' | 'acao' | 'terror' | 'romance' | 'infantil' | 'ficcao' | 'policial' | 'realidade' | 'jornalismo';

export interface Talento {
  id: string;
  categoria: CategoriaTalento;
  nome: string;
  genero: 'f' | 'm';
  idade: number;
  fama: number; // 0–100
  talento: number; // 0–100
  especialidades: Especialidade[];
  cache: number; // cachê por episódio (R$)
}

export const CATEGORIAS: Record<CategoriaTalento, { nome: string; plural: string; total: number; emoji: string; fatorCache: number }> = {
  ator: { nome: 'Ator/Atriz', plural: 'Atores e atrizes', total: 5300, emoji: '🎭', fatorCache: 1 },
  diretor: { nome: 'Diretor(a)', plural: 'Diretores', total: 1500, emoji: '📣', fatorCache: 1.4 },
  roteirista: { nome: 'Roteirista', plural: 'Roteiristas', total: 2000, emoji: '✍️', fatorCache: 0.9 },
  produtor: { nome: 'Produtor(a)', plural: 'Produtores', total: 4500, emoji: '🎬', fatorCache: 0.8 },
  apresentador: { nome: 'Apresentador(a)', plural: 'Apresentadores', total: 200, emoji: '🎤', fatorCache: 1.6 },
  jurado: { nome: 'Jurado(a)', plural: 'Jurados', total: 100, emoji: '⚖️', fatorCache: 1.2 },
};

export const ESPECIALIDADES: Record<Especialidade, string> = {
  drama: 'Drama', comedia: 'Comédia', acao: 'Ação', terror: 'Terror', romance: 'Romance', infantil: 'Infantil',
  ficcao: 'Ficção científica', policial: 'Policial', realidade: 'Reality/Auditório', jornalismo: 'Jornalismo',
};

const NOMES_F = ['Ana', 'Beatriz', 'Camila', 'Débora', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Karina', 'Larissa', 'Mariana', 'Natália', 'Olívia', 'Patrícia', 'Renata', 'Sofia', 'Tatiana', 'Valéria', 'Yasmin', 'Bruna', 'Clara', 'Daniela', 'Elisa', 'Flávia', 'Giovana', 'Heloísa', 'Iara', 'Joana', 'Lívia', 'Marina', 'Nina', 'Paula', 'Raquel', 'Sabrina', 'Tainá', 'Vitória', 'Luana', 'Cecília'];
const NOMES_M = ['André', 'Bruno', 'Caio', 'Diego', 'Eduardo', 'Felipe', 'Gustavo', 'Henrique', 'Igor', 'João', 'Leonardo', 'Marcelo', 'Nicolas', 'Otávio', 'Paulo', 'Rafael', 'Samuel', 'Thiago', 'Vinícius', 'Wagner', 'Arthur', 'Bernardo', 'Carlos', 'Davi', 'Enzo', 'Fábio', 'Gabriel', 'Heitor', 'Ícaro', 'Júlio', 'Lucas', 'Mateus', 'Murilo', 'Pedro', 'Ricardo', 'Sérgio', 'Tomás', 'Vitor', 'Renan', 'Danilo'];
const SOBRENOMES = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Farias', 'Gomes', 'Holanda', 'Lacerda', 'Macedo', 'Nogueira', 'Oliveira', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Teixeira', 'Valadares', 'Xavier', 'Andrade', 'Bittencourt', 'Coutinho', 'Dantas', 'Freitas', 'Guimarães', 'Leme', 'Medeiros', 'Novaes', 'Pimentel', 'Rangel', 'Sampaio', 'Torres', 'Vasconcelos', 'Brandão', 'Campos', 'Falcão', 'Lins', 'Moraes', 'Prado', 'Rocha', 'Salles', 'Vidal', 'Monteiro', 'Paiva', 'Aragão'];
const LISTA_ESP = Object.keys(ESPECIALIDADES) as Especialidade[];

function semente(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function aleatorio(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<string, Talento>();

/** Gera (sempre igual) o talento de número n da categoria. */
export function talento(categoria: CategoriaTalento, n: number): Talento {
  const id = `${categoria}-${n}`;
  const guardado = cache.get(id);
  if (guardado) return guardado;
  const r = aleatorio(semente(id));
  const genero: 'f' | 'm' = r() < 0.5 ? 'f' : 'm';
  const nome = `${(genero === 'f' ? NOMES_F : NOMES_M)[Math.floor(r() * 40)]} ${SOBRENOMES[Math.floor(r() * SOBRENOMES.length)]}`;
  const fama = Math.round(Math.pow(r(), 2.2) * 100); // a maioria é pouco conhecida
  const talentoV = Math.round(Math.min(100, Math.max(5, 25 + r() * 55 + fama * 0.2)));
  const nEsp = categoria === 'apresentador' || categoria === 'jurado' ? 1 : r() < 0.6 ? 1 : 2;
  const especialidades: Especialidade[] = [];
  while (especialidades.length < nEsp) {
    const esp = categoria === 'apresentador' || categoria === 'jurado' ? (r() < 0.7 ? 'realidade' : 'jornalismo') : LISTA_ESP[Math.floor(r() * LISTA_ESP.length)];
    if (!especialidades.includes(esp)) especialidades.push(esp);
  }
  const idade = 18 + Math.floor(r() * 60);
  const cacheV = Math.round((1500 + fama * fama * 22 + talentoV * 120) * CATEGORIAS[categoria].fatorCache / 500) * 500;
  const t: Talento = { id, categoria, nome, genero, idade, fama, talento: talentoV, especialidades, cache: cacheV };
  cache.set(id, t);
  return t;
}

export function porId(id: string): Talento | null {
  const [cat, num] = id.split('-');
  if (!(cat in CATEGORIAS)) return null;
  const n = Number(num);
  if (!Number.isInteger(n) || n < 0 || n >= CATEGORIAS[cat as CategoriaTalento].total) return null;
  return talento(cat as CategoriaTalento, n);
}

export interface FiltroTalentos {
  busca?: string;
  especialidade?: Especialidade | '';
  genero?: 'f' | 'm' | '';
  famaMin?: number;
  cacheMax?: number;
  idadeMin?: number;
  idadeMax?: number;
  ordem?: 'fama' | 'talento' | 'cache';
}

/** Lista talentos de uma categoria com filtros (para a busca de elenco). */
export function buscarTalentos(categoria: CategoriaTalento, f: FiltroTalentos = {}, limite = 60) {
  const total = CATEGORIAS[categoria].total;
  const busca = (f.busca || '').trim().toLowerCase();
  const res: Talento[] = [];
  for (let n = 0; n < total; n++) {
    const t = talento(categoria, n);
    if (busca && !t.nome.toLowerCase().includes(busca)) continue;
    if (f.especialidade && !t.especialidades.includes(f.especialidade)) continue;
    if (f.genero && t.genero !== f.genero) continue;
    if (f.famaMin && t.fama < f.famaMin) continue;
    if (f.cacheMax && t.cache > f.cacheMax) continue;
    if (f.idadeMin && t.idade < f.idadeMin) continue;
    if (f.idadeMax && t.idade > f.idadeMax) continue;
    res.push(t);
  }
  const ordem = f.ordem || 'fama';
  res.sort((a, b) => (ordem === 'cache' ? a.cache - b.cache : b[ordem] - a[ordem]));
  return { total: res.length, itens: res.slice(0, limite) };
}
