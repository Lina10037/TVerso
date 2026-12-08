// Tipos do motor de simulação do TVerso.

/** Públicos: 0 infantil, 1 jovem, 2 adulto, 3 sênior */
export type Publico = [number, number, number, number];

export type Formato = 'filme' | 'serie' | 'casa';

export type GeneroId =
  | 'telejornal' | 'novela' | 'acao' | 'comedia' | 'drama' | 'terror' | 'policial' | 'sitcom'
  | 'infantil' | 'reality' | 'auditorio' | 'esporte' | 'documentario' | 'talkshow' | 'culinaria'
  | 'ficcao' | 'minisserie' | 'humor';

export interface Genero {
  id: GeneroId;
  nome: string;
  emoji: string;
  formato: Formato;
  afinidade: Publico;
  horasBoas: number[];
  duracao: [number, number];
  classificacao: number[];
  palavrasA: string[];
  palavrasB: string[];
}

export interface Programa {
  id: string;
  titulo: string;
  genero: GeneroId;
  formato: Formato;
  qualidade: number; // 0–100
  ano: number;
  duracao: number; // horas
  episodios: number; // série: total; filme: 1; casa: 0 (contínuo)
  exibicoes: number; // licença: nº de exibições; casa: -1 (ilimitado)
  classificacao: number; // 0 (livre), 10, 12, 14, 16, 18
  preco: number; // filme/série: licença; casa: custo por exibição
}

export interface ItemAcervo {
  programaId: string;
  restantes: number; // -1 = ilimitado
  episodio: number; // próximo episódio (séries)
  frescor: number; // 0–1
  exibidos: number;
}

export interface Celula {
  p: string; // programaId
  parte: number; // 0 = início do bloco
}

export type TipoEmissora = 'aberta' | 'cabo' | 'dupla';

export type FaixaId = 'manha' | 'tarde' | 'nobre' | 'noite';

export interface Contrato {
  id: string;
  anunciante: string;
  faixa: FaixaId;
  minPontos: number;
  total: number;
  feitos: number;
  valor: number; // por exibição
  multa: number;
  prazoDia: number; // dia absoluto limite
}

export type Categoria =
  | 'comerciais' | 'patrocinio' | 'assinaturas' | 'licencas' | 'producao'
  | 'custosFixos' | 'multas' | 'juros' | 'investimentos' | 'emprestimos';

export interface Canal {
  id: string;
  nome: string;
  cor: string;
  tipo: TipoEmissora;
  jogador: boolean;
  logo?: string; // imagem (data URL) enviada pelo jogador
  numero: number; // número do canal (aberta) ou posição no pacote (cabo)
  noAr: boolean;
  concessao: boolean;
  transmissor: string | null;
  contratoCabo: boolean;
  caixa: number;
  prestigio: number; // 0–100
  cobertura: number; // 0–1 (aberta)
  assinantes: number; // milhões (cabo)
  acervo: ItemAcervo[];
  grade: (Celula | null)[][]; // [dia 0–6][slot]
  nivelComercial: 0 | 1 | 2;
  contratos: Contrato[];
  emprestimo: number;
  somaPontos: number;
  horasMedidas: number;
  fin: Partial<Record<Categoria, number>>;
}

export interface Noticia {
  id: string;
  dia: number;
  hora: number;
  texto: string;
  tipo: 'bom' | 'ruim' | 'info';
}

export interface Post {
  id: string;
  autor: string;
  avatar: string; // emoji ou cor
  texto: string;
  dia: number;
  hora: number;
  curtidas: number;
  eu?: boolean;
}

export interface Evento {
  texto: string;
  tv: number; // multiplicador de TVs ligadas
  genero?: GeneroId;
  bonus?: number;
}

export interface SemanaResumo {
  semana: number;
  canais: Record<string, { pontos: number; caixa: number; resultado: number; prestigio: number }>;
}

export interface Estado {
  versao: number;
  modo: 'single' | 'multi';
  regiao: string;
  pop: number; // milhões de telespectadores na região
  dia: number; // dia absoluto (0 = Seg da semana 1)
  hora: number;
  velocidade: number;
  canais: Canal[];
  programas: Record<string, Programa>;
  mercado: string[];
  ofertas: Contrato[];
  /** audiência de hoje: [slot] → canalId → pontos */
  audHoje: (Record<string, number> | null)[];
  audOntem: (Record<string, number> | null)[];
  historico: SemanaResumo[];
  noticias: Noticia[];
  evento: Evento | null;
  falido: boolean;
  seq: number;
  /** rede social do single player (posts dos robôs e do jogador) */
  social?: Post[];
}
