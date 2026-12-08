import type { FaixaId, Genero, GeneroId, Programa, Publico } from './tipos';

/** População de referência (milhões). O equilíbrio do jogo foi feito para 13 mi (Rio de Janeiro). */
export const POP = 13;

export interface Regiao { id: string; nome: string; pop: number }
/** Regiões: a TV aberta só alcança a própria região (raio da cidade). pop = milhões de telespectadores. */
export const REGIOES: Regiao[] = [
  { id: 'sp', nome: 'São Paulo', pop: 21 },
  { id: 'rj', nome: 'Rio de Janeiro', pop: 13 },
  { id: 'bh', nome: 'Belo Horizonte', pop: 6 },
  { id: 'bsb', nome: 'Brasília', pop: 4.8 },
  { id: 'poa', nome: 'Porto Alegre', pop: 4.4 },
  { id: 'rec', nome: 'Recife', pop: 4 },
  { id: 'ssa', nome: 'Salvador', pop: 4 },
  { id: 'for', nome: 'Fortaleza', pop: 4 },
  { id: 'cwb', nome: 'Curitiba', pop: 3.7 },
  { id: 'mao', nome: 'Manaus', pop: 2.4 },
];

/** Transmissores: definem a cobertura inicial do sinal aberto. Preço base (multiplicado pelo tamanho do mercado). */
export const TRANSMISSORES = [
  { id: 'basico', nome: 'Transmissor básico', cobertura: 0.3, preco: 500_000 },
  { id: 'pro', nome: 'Transmissor profissional', cobertura: 0.45, preco: 1_100_000 },
  { id: 'digital', nome: 'Transmissor digital', cobertura: 0.6, preco: 2_000_000 },
];
/** Canais (números) que podem ser concedidos em cada região. VHF 2–13, UHF 14–69. */
export const NUMEROS_CANAL = [2, 4, 5, 7, 9, 11, 13, 16, 22, 28, 34, 41, 47, 53];
export const precoConcessao = (n: number) => (n <= 13 ? 1_800_000 : 1_000_000);
export const bonusConcessao = (n: number) => (n <= 13 ? 0.05 : 0);
export const CARREGAMENTO_CABO = 900_000;

/** Horários no ar: 06h às 01h (20 faixas de 1 hora) */
/** 24 horas do dia (a programação agora vai das 00:00 às 24:00, em minutos). */
export const HORAS = Array.from({ length: 24 }, (_, h) => h);
/** @deprecated use HORAS */
export const SLOTS = HORAS;
export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const DIAS_LONGO = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const PUBLICOS = ['Infantil', 'Jovem', 'Adulto', 'Sênior'];

/** Públicos-alvo de canal fechado. idx = qual dos 4 públicos o canal atrai mais. */
export const PUBLICOS_CANAL: Record<import('./tipos').PublicoCanal, { nome: string; emoji: string; desc: string; idx: number | null }> = {
  livre: { nome: 'Livre', emoji: '🌈', desc: 'Para toda a família, como a TV aberta. Sem bônus nem penalidade.', idx: null },
  infantil: { nome: 'Infantil', emoji: '🧸', desc: 'Desenhos e programas para crianças. Crianças viram fãs; adultos quase não assistem.', idx: 0 },
  adolescente: { nome: 'Adolescente', emoji: '🎧', desc: 'Séries teen, animes, música e humor. Público jovem fiel.', idx: 1 },
  adulto: { nome: 'Adulto', emoji: '🍷', desc: 'Filmes, séries e conteúdo +16/+18, à noite e de madrugada.', idx: 2 },
  nostalgico: { nome: 'Nostálgico', emoji: '📼', desc: 'Clássicos e programas antigos. Quanto mais antigo, mais saudade (e mais público sênior).', idx: 3 },
};

/** Fração das TVs ligadas por hora */
export const TV_LIGADA: Record<number, number> = {
  0: 0.18, 1: 0.1, 2: 0.06, 3: 0.04, 4: 0.04, 5: 0.06, 6: 0.08, 7: 0.12, 8: 0.14, 9: 0.14, 10: 0.14, 11: 0.17,
  12: 0.27, 13: 0.28, 14: 0.19, 15: 0.18, 16: 0.19, 17: 0.23, 18: 0.31, 19: 0.43, 20: 0.53, 21: 0.58, 22: 0.48, 23: 0.32,
};

/** Composição do público por hora: [infantil, jovem, adulto, sênior] */
export function mixPublico(h: number): Publico {
  if (h >= 6 && h <= 8) return [0.25, 0.15, 0.35, 0.25];
  if (h >= 9 && h <= 11) return [0.35, 0.1, 0.2, 0.35];
  if (h >= 12 && h <= 13) return [0.15, 0.2, 0.35, 0.3];
  if (h >= 14 && h <= 17) return [0.3, 0.25, 0.15, 0.3];
  if (h >= 18 && h <= 19) return [0.15, 0.25, 0.35, 0.25];
  if (h >= 20 && h <= 22) return [0.07, 0.28, 0.42, 0.23];
  if (h >= 1 && h <= 5) return [0.01, 0.38, 0.47, 0.14];
  return [0.02, 0.4, 0.45, 0.13];
}

export const FAIXAS: Record<FaixaId, { nome: string; horas: number[]; preco: number }> = {
  madrugada: { nome: 'Madrugada (01h–05h)', horas: [1, 2, 3, 4, 5], preco: 0.4 },
  manha: { nome: 'Manhã (06h–11h)', horas: [6, 7, 8, 9, 10, 11], preco: 0.7 },
  tarde: { nome: 'Tarde (12h–17h)', horas: [12, 13, 14, 15, 16, 17], preco: 1 },
  nobre: { nome: 'Horário nobre (18h–22h)', horas: [18, 19, 20, 21, 22], preco: 1.8 },
  noite: { nome: 'Noite (23h–00h)', horas: [23, 0], preco: 1.1 },
};

export function faixaDaHora(h: number): FaixaId {
  if (h >= 6 && h <= 11) return 'manha';
  if (h >= 12 && h <= 17) return 'tarde';
  if (h >= 18 && h <= 22) return 'nobre';
  if (h >= 1 && h <= 5) return 'madrugada';
  return 'noite';
}

/** Receita de comerciais por milhão de espectadores por hora */
export const PRECO_MILHAO = 69000;

export const GENEROS: Record<GeneroId, Genero> = {
  telejornal: { id: 'telejornal', nome: 'Telejornal', emoji: '🗞️', formato: 'casa', afinidade: [0.1, 0.4, 1.1, 1.3], horasBoas: [7, 12, 13, 19, 20, 23], duracao: [30, 60], classificacao: [0],
    palavrasA: ['Jornal', 'Notícias', 'Edição', 'Repórter', 'Plantão'], palavrasB: ['da Manhã', 'do Meio-Dia', 'da Noite', 'Nacional', 'em Foco', 'Brasil'] },
  novela: { id: 'novela', nome: 'Novela', emoji: '💔', formato: 'serie', afinidade: [0.2, 0.7, 1.1, 1.3], horasBoas: [14, 18, 19, 20, 21], duracao: [45, 50], classificacao: [10, 12, 14],
    palavrasA: ['Amor', 'Coração', 'Destino', 'Segredos', 'Paixão', 'Herança', 'Laços'], palavrasB: ['de Verão', 'Proibido', 'Selvagem', 'de Família', 'do Sertão', 'em Fuga', 'Eterno'] },
  acao: { id: 'acao', nome: 'Filme de Ação', emoji: '💥', formato: 'filme', afinidade: [0.3, 1.3, 0.9, 0.5], horasBoas: [20, 21, 22, 23], duracao: [100, 130], classificacao: [12, 14, 16],
    palavrasA: ['Operação', 'Fúria', 'Missão', 'Alvo', 'Impacto', 'Resgate'], palavrasB: ['Final', 'Noturna', 'em Chamas', 'Sem Volta', 'Mortal', 'Explosivo'] },
  comedia: { id: 'comedia', nome: 'Filme de Comédia', emoji: '😂', formato: 'filme', afinidade: [0.6, 1.2, 0.9, 0.7], horasBoas: [14, 15, 16, 21, 22], duracao: [90, 110], classificacao: [0, 10, 12],
    palavrasA: ['Confusão', 'Férias', 'Casamento', 'Trapalhadas', 'Vizinhos', 'Herdeiros'], palavrasB: ['Malucas', 'em Dobro', 'no Paraíso', 'do Barulho', 'à Brasileira', 'Sem Freio'] },
  drama: { id: 'drama', nome: 'Filme de Drama', emoji: '🎭', formato: 'filme', afinidade: [0.1, 0.6, 1.2, 1.1], horasBoas: [21, 22, 23], duracao: [100, 130], classificacao: [10, 12, 14],
    palavrasA: ['Silêncio', 'Memórias', 'Lágrimas', 'O Último', 'Cartas', 'Horizonte'], palavrasB: ['de Inverno', 'Perdidas', 'do Mar', 'Adeus', 'de um Pai', 'Distante'] },
  terror: { id: 'terror', nome: 'Filme de Terror', emoji: '👻', formato: 'filme', afinidade: [0, 1.3, 0.7, 0.3], horasBoas: [23, 0, 1], duracao: [85, 105], classificacao: [16, 18],
    palavrasA: ['A Casa', 'Sombras', 'O Ritual', 'Maldição', 'Pesadelo', 'O Porão'], palavrasB: ['Sangrenta', 'da Meia-Noite', 'Proibido', 'Eterno', 'do Lago', 'Esquecido'] },
  policial: { id: 'policial', nome: 'Série Policial', emoji: '🚔', formato: 'serie', afinidade: [0.1, 0.9, 1.2, 1], horasBoas: [21, 22, 23], duracao: [42, 50], classificacao: [12, 14, 16],
    palavrasA: ['Distrito', 'Delegacia', 'Investigação', 'Agentes', 'Divisão', 'Caso'], palavrasB: ['Central', 'Zero', 'Criminal', 'Especial', 'Aberto', '24h'] },
  sitcom: { id: 'sitcom', nome: 'Sitcom', emoji: '🛋️', formato: 'serie', afinidade: [0.5, 1.2, 0.9, 0.6], horasBoas: [12, 13, 18, 19, 20], duracao: [22, 26], classificacao: [0, 10],
    palavrasA: ['Família', 'Apartamento', 'Turma', 'República', 'Escritório', 'Vila'], palavrasB: ['Maluca', '302', 'do Barulho', 'Feliz', 'em Crise', 'da Esquina'] },
  infantil: { id: 'infantil', nome: 'Desenho Infantil', emoji: '🧸', formato: 'serie', afinidade: [1.6, 0.4, 0.15, 0.2], horasBoas: [7, 8, 9, 10, 11, 15, 16, 17], duracao: [22, 25], classificacao: [0],
    palavrasA: ['Turminha', 'Aventuras', 'Patrulha', 'Mundo', 'Clube', 'Planeta'], palavrasB: ['do Pipoca', 'Mágica', 'dos Bichos', 'Encantado', 'Estelar', 'da Floresta'] },
  reality: { id: 'reality', nome: 'Reality Show', emoji: '📹', formato: 'serie', afinidade: [0.2, 1.3, 0.9, 0.5], horasBoas: [21, 22, 23], duracao: [60, 90], classificacao: [12, 14],
    palavrasA: ['A Casa', 'Ilha', 'Desafio', 'Confinados', 'O Grande', 'Fazenda'], palavrasB: ['dos Famosos', 'Total', 'Extremo', 'Brasil', 'ao Vivo', 'Final'] },
  auditorio: { id: 'auditorio', nome: 'Programa de Auditório', emoji: '🎤', formato: 'casa', afinidade: [0.5, 0.6, 0.9, 1.3], horasBoas: [12, 13, 14, 15, 16], duracao: [90, 150], classificacao: [0],
    palavrasA: ['Domingo', 'Show', 'Programa', 'Tarde', 'Festa'], palavrasB: ['Legal', 'do Milhão', 'Animado', 'em Família', 'de Prêmios'] },
  esporte: { id: 'esporte', nome: 'Esporte', emoji: '⚽', formato: 'casa', afinidade: [0.3, 1.1, 1.2, 0.8], horasBoas: [12, 13, 16, 17, 21, 22], duracao: [105, 120], classificacao: [0],
    palavrasA: ['Futebol', 'Arena', 'Mesa', 'Gol', 'Esporte'], palavrasB: ['ao Vivo', 'Total', 'Redonda', 'de Placa', 'Show'] },
  documentario: { id: 'documentario', nome: 'Documentário', emoji: '🌎', formato: 'filme', afinidade: [0.3, 0.5, 1, 1.1], horasBoas: [10, 11, 15, 23, 0], duracao: [45, 95], classificacao: [0, 10],
    palavrasA: ['Planeta', 'Oceanos', 'Amazônia', 'Civilizações', 'Universo', 'Cidades'], palavrasB: ['Selvagem', 'Profundos', 'Viva', 'Perdidas', 'Infinito', 'Secretas'] },
  talkshow: { id: 'talkshow', nome: 'Talk Show', emoji: '🛋️', formato: 'casa', afinidade: [0.1, 0.8, 1, 0.8], horasBoas: [23, 0], duracao: [45, 60], classificacao: [10, 12],
    palavrasA: ['Papo', 'Conversa', 'Noite', 'Sofá', 'Prosa'], palavrasB: ['Franco', 'Afiada', 'Adentro', 'das Estrelas', 'Boa'] },
  culinaria: { id: 'culinaria', nome: 'Culinária', emoji: '🍳', formato: 'casa', afinidade: [0.1, 0.4, 1, 1.2], horasBoas: [9, 10, 11, 12], duracao: [30, 45], classificacao: [0],
    palavrasA: ['Cozinha', 'Panela', 'Sabor', 'Receitas', 'Mesa'], palavrasB: ['da Vovó', 'de Pressão', 'Brasil', 'Rápidas', 'Posta'] },
  ficcao: { id: 'ficcao', nome: 'Ficção Científica', emoji: '🚀', formato: 'serie', afinidade: [0.4, 1.3, 0.8, 0.4], horasBoas: [22, 23, 0], duracao: [42, 55], classificacao: [10, 12, 14],
    palavrasA: ['Galáxia', 'Órbita', 'Colônia', 'Androides', 'Portal', 'Estação'], palavrasB: ['Perdida', 'Zero', 'Marte', '2099', 'Infinita', 'Ômega'] },
  minisserie: { id: 'minisserie', nome: 'Minissérie', emoji: '🎬', formato: 'serie', afinidade: [0.1, 0.7, 1.2, 1], horasBoas: [22, 23], duracao: [45, 55], classificacao: [12, 14, 16],
    palavrasA: ['Os Anos', 'Coronel', 'A Revolta', 'Cangaço', 'Império', 'O Julgamento'], palavrasB: ['Rebeldes', 'de Ferro', 'do Sertão', 'Dourados', 'de Sangue', 'Final'] },
  bloco_infantil: { id: 'bloco_infantil', nome: 'Programa Infantil (bloco)', emoji: '🎈', formato: 'casa', afinidade: [1.7, 0.3, 0.1, 0.25], horasBoas: [7, 8, 9, 10, 11, 15, 16, 17], duracao: [120, 240], classificacao: [0],
    palavrasA: ['Bom Dia', 'Clube', 'Turma', 'TV', 'Sessão', 'Manhã'], palavrasB: ['& Companhia', 'da Criançada', 'Animada', 'Mágica', 'Feliz', 'do Balão'] },
  anime: { id: 'anime', nome: 'Anime', emoji: '🍥', formato: 'serie', afinidade: [0.8, 1.5, 0.5, 0.1], horasBoas: [8, 9, 10, 15, 16, 17, 18, 0], duracao: [22, 25], classificacao: [10, 12, 14],
    palavrasA: ['Guerreiros', 'Lâmina', 'Dragão', 'Academia', 'Ninja', 'Robô'], palavrasB: ['Estelar', 'do Destino', 'Z', 'Sombrio', 'Lendário', 'Celestial'] },
  animacao: { id: 'animacao', nome: 'Filme de Animação', emoji: '🎠', formato: 'filme', afinidade: [1.5, 0.8, 0.6, 0.5], horasBoas: [10, 14, 15, 16, 19], duracao: [80, 100], classificacao: [0, 10],
    palavrasA: ['A Jornada', 'O Reino', 'Os Amigos', 'O Pequeno', 'A Ilha', 'O Segredo'], palavrasB: ['Encantado', 'da Floresta', 'do Oceano', 'Gelado', 'das Nuvens', 'Perdido'] },
  romance: { id: 'romance', nome: 'Filme de Romance', emoji: '💞', formato: 'filme', afinidade: [0.1, 0.9, 1.1, 0.9], horasBoas: [14, 15, 21, 22], duracao: [95, 120], classificacao: [10, 12, 14],
    palavrasA: ['Amor', 'Um Verão', 'Cartas', 'Encontro', 'Promessa', 'Coração'], palavrasB: ['em Paris', 'Inesquecível', 'de Outono', 'Proibido', 'para Sempre', 'no Litoral'] },
  suspense: { id: 'suspense', nome: 'Filme de Suspense', emoji: '🕵️', formato: 'filme', afinidade: [0.05, 1.1, 1.2, 0.7], horasBoas: [22, 23, 0], duracao: [95, 125], classificacao: [14, 16],
    palavrasA: ['O Suspeito', 'Testemunha', 'Sem Rastro', 'A Janela', 'O Cofre', 'Labirinto'], palavrasB: ['Oculto', 'da Noite', 'Silencioso', 'Fatal', 'Final', 'do Medo'] },
  teen: { id: 'teen', nome: 'Série Teen', emoji: '🎒', formato: 'serie', afinidade: [0.6, 1.6, 0.4, 0.2], horasBoas: [15, 16, 17, 18, 19], duracao: [40, 50], classificacao: [10, 12, 14],
    palavrasA: ['Colégio', 'Turma', 'Rebeldes', 'Galera', 'Malhação', 'Geração'], palavrasB: ['do Barulho', 'Z', 'em Férias', 'Sonhadora', 'Conectada', 'Total'] },
  dorama: { id: 'dorama', nome: 'Dorama', emoji: '🌸', formato: 'serie', afinidade: [0.1, 1.3, 0.9, 0.5], horasBoas: [14, 15, 22, 23], duracao: [50, 70], classificacao: [10, 12],
    palavrasA: ['Flor', 'Lua', 'Herdeiro', 'Destino', 'Promessa', 'Café'], palavrasB: ['de Seul', 'de Cerejeira', 'Secreto', 'da Primavera', 'Real', 'Escondido'] },
  classico: { id: 'classico', nome: 'Clássico da TV', emoji: '📼', formato: 'serie', afinidade: [0.3, 0.3, 0.8, 1.6], horasBoas: [10, 11, 14, 15, 23, 0], duracao: [25, 50], classificacao: [0, 10],
    palavrasA: ['Os Trapalhões', 'Vila', 'Sítio', 'Família', 'Agente', 'Turma'], palavrasB: ['Clássicos', 'de Ouro', 'dos Anos 80', 'da Saudade', 'Retrô', 'Eterna'] },
  game: { id: 'game', nome: 'Game Show', emoji: '🎲', formato: 'casa', afinidade: [0.5, 1, 1, 1], horasBoas: [13, 14, 19, 20, 21], duracao: [45, 60], classificacao: [0],
    palavrasA: ['Roda', 'Quem Sabe', 'Caixa', 'Jogo', 'Desafio'], palavrasB: ['da Fortuna', 'Mais', 'Misteriosa', 'do Milhão', 'Relâmpago'] },
  variedades: { id: 'variedades', nome: 'Variedades (matinal)', emoji: '☀️', formato: 'casa', afinidade: [0.3, 0.3, 1, 1.3], horasBoas: [7, 8, 9, 10, 11], duracao: [60, 120], classificacao: [0],
    palavrasA: ['Mais', 'Manhã', 'Encontro', 'Bem', 'Hoje'], palavrasB: ['Você', 'Leve', 'em Casa', 'Estar', 'Brasil'] },
  revista: { id: 'revista', nome: 'Revista Eletrônica', emoji: '📺', formato: 'casa', afinidade: [0.2, 0.9, 1.2, 1.1], horasBoas: [20, 21, 22], duracao: [90, 120], classificacao: [10],
    palavrasA: ['Fantástico', 'Domingo', 'Revista', 'Repórter', 'Show'], palavrasB: ['Show da Vida', 'Espetacular', 'Semanal', 'Especial', 'Total'] },
  musical: { id: 'musical', nome: 'Programa Musical', emoji: '🎵', formato: 'casa', afinidade: [0.3, 1.4, 0.8, 0.6], horasBoas: [14, 15, 16, 17, 22, 23], duracao: [45, 90], classificacao: [0],
    palavrasA: ['Palco', 'Som', 'Acústico', 'Batida', 'Festival'], palavrasB: ['Brasil', 'ao Vivo', 'Total', 'da Galera', 'Pop'] },
  pre_escolar: { id: 'pre_escolar', nome: 'Desenho Pré-escolar', emoji: '🐣', formato: 'serie', afinidade: [1.9, 0.1, 0.1, 0.25], horasBoas: [7, 8, 9, 10, 11, 15, 16, 17], duracao: [11, 13], classificacao: [0],
    palavrasA: ['Bebê', 'Pintinho', 'Ursinho', 'Fadinha', 'Patinho', 'Tatu'], palavrasB: ['Curioso', 'Amarelinho', 'e os Amigos', 'Brincalhão', 'Saltitante', 'Sonhador'] },
  educativo: { id: 'educativo', nome: 'Educativo Infantil', emoji: '🔤', formato: 'casa', afinidade: [1.4, 0.3, 0.4, 0.5], horasBoas: [8, 9, 10, 11, 14, 15, 16], duracao: [25, 45], classificacao: [0],
    palavrasA: ['Castelo', 'Rua', 'Clube', 'Mundo', 'Laboratório'], palavrasB: ['do Saber', 'dos Números', 'das Letras', 'da Ciência', 'Curioso'] },
  infantil_live: { id: 'infantil_live', nome: 'Série Infantil (live-action)', emoji: '🧒', formato: 'serie', afinidade: [1.5, 0.6, 0.3, 0.4], horasBoas: [14, 15, 16, 17, 18], duracao: [22, 30], classificacao: [0, 10],
    palavrasA: ['Detetives', 'Turma', 'Acampamento', 'Escola', 'Irmãos'], palavrasB: ['Mirins', 'do Bairro', 'Maluco', 'de Magia', 'Aventureiros'] },
  policialesco: { id: 'policialesco', nome: 'Policial (jornalismo popular)', emoji: '🚓', formato: 'casa', afinidade: [0, 0.7, 1.2, 1.3], horasBoas: [12, 13, 17, 18], duracao: [60, 120], classificacao: [12, 14],
    palavrasA: ['Cidade', 'Alerta', 'Brasil', 'Plantão', 'Patrulha'], palavrasB: ['Urgente', 'Policial', 'na TV', 'da Cidade', '190'] },
  debate: { id: 'debate', nome: 'Debate / Mesa', emoji: '🗣️', formato: 'casa', afinidade: [0, 0.6, 1.2, 1.1], horasBoas: [22, 23, 0], duracao: [60, 90], classificacao: [0, 10],
    palavrasA: ['Roda', 'Mesa', 'Ponto', 'Arena', 'Opinião'], palavrasB: ['Viva', 'de Debate', 'Crítico', 'Aberta', 'Nacional'] },
  rural: { id: 'rural', nome: 'Programa Rural', emoji: '🚜', formato: 'casa', afinidade: [0.2, 0.3, 1, 1.4], horasBoas: [5, 6, 7], duracao: [30, 60], classificacao: [0],
    palavrasA: ['Globo', 'Terra', 'Campo', 'Canal', 'Brasil'], palavrasB: ['Rural', 'Fértil', 'e Lavoura', 'do Agro', 'Caipira'] },
  religioso: { id: 'religioso', nome: 'Programa Religioso', emoji: '🙏', formato: 'casa', afinidade: [0.2, 0.3, 0.8, 1.5], horasBoas: [5, 6, 7, 23, 0], duracao: [30, 60], classificacao: [0],
    palavrasA: ['Momento', 'Palavra', 'Luz', 'Caminho', 'Hora'], palavrasB: ['de Fé', 'de Paz', 'Divina', 'da Esperança', 'Abençoada'] },
  luta: { id: 'luta', nome: 'Luta / MMA', emoji: '🥊', formato: 'casa', afinidade: [0, 1.3, 1.1, 0.4], horasBoas: [22, 23, 0], duracao: [90, 150], classificacao: [14, 16],
    palavrasA: ['Combate', 'Arena', 'Noite', 'Octógono', 'Ringue'], palavrasB: ['Total', 'de Lutas', 'Extremo', 'Brasil', 'Fight'] },
  humor: { id: 'humor', nome: 'Humor', emoji: '🤡', formato: 'casa', afinidade: [0.3, 1.2, 1, 0.7], horasBoas: [20, 21, 22, 23], duracao: [25, 45], classificacao: [10, 12, 14],
    palavrasA: ['Zorra', 'Risada', 'Escolinha', 'Praça', 'Gargalhada'], palavrasB: ['Geral', 'Nossa', 'do Professor', 'da Alegria', 'Total'] },
};

export const LISTA_GENEROS = Object.values(GENEROS);

export const ANUNCIANTES = [
  'Refrigerantes Brisa', 'Banco Solar', 'Lojas Tropicália', 'Supermercados Vitória', 'Sabão Nuvem',
  'Carros Veloz', 'Pizzaria Napolitana', 'Brinquedos Pipoca', 'Cerveja Litoral', 'Seguros Âncora',
  'Telefonia Conecta', 'Chocolates Doce Lar', 'Farmácias Bem-Estar', 'Moda Aurora', 'Café Serrano',
  'Construtora Pilar', 'Eletro Faísca', 'Biscoitos Crocante', 'Companhia Aérea Céu Azul', 'Shampoo Seda Fina',
  'Motos Trovão', 'Viagens Horizonte', 'Games Arena', 'Fast Burger',
];

/** Nichos para organizar os formatos (um formato pode estar em mais de um). */
export const NICHOS: { id: string; nome: string; emoji: string; generos: GeneroId[] }[] = [
  { id: 'infantil', nome: 'Infantil', emoji: '🧸', generos: ['pre_escolar', 'infantil', 'infantil_live', 'educativo', 'bloco_infantil', 'animacao', 'anime'] },
  { id: 'jovem', nome: 'Jovem', emoji: '🎧', generos: ['teen', 'anime', 'sitcom', 'reality', 'musical', 'luta'] },
  { id: 'dramaturgia', nome: 'Dramaturgia', emoji: '🎭', generos: ['novela', 'minisserie', 'policial', 'dorama', 'ficcao', 'sitcom'] },
  { id: 'filmes', nome: 'Filmes', emoji: '🎬', generos: ['acao', 'comedia', 'drama', 'romance', 'suspense', 'terror', 'animacao', 'documentario'] },
  { id: 'jornalismo', nome: 'Jornalismo', emoji: '🗞️', generos: ['telejornal', 'policialesco', 'revista', 'debate', 'rural'] },
  { id: 'entretenimento', nome: 'Entretenimento', emoji: '🎤', generos: ['auditorio', 'variedades', 'game', 'talkshow', 'humor', 'culinaria', 'musical', 'religioso'] },
  { id: 'esporte', nome: 'Esporte', emoji: '⚽', generos: ['esporte', 'luta'] },
  { id: 'nostalgia', nome: 'Nostalgia', emoji: '📼', generos: ['classico'] },
];

/** Tipo de conteúdo de um programa da casa: muda quem assiste e quanto custa. */
export const TONS: Record<import('./tipos').TomConteudo, { nome: string; emoji: string; desc: string; publico: Publico; custo: number }> = {
  familia: { nome: 'Família', emoji: '👨‍👩‍👧', desc: 'Leve, para todas as idades. Crianças e idosos gostam.', publico: [1.25, 0.85, 0.95, 1.2], custo: 1 },
  popular: { nome: 'Popular', emoji: '📣', desc: 'Polêmicas, emoção e prêmios. Mais barato, forte com adultos e idosos.', publico: [0.9, 0.9, 1.15, 1.2], custo: 0.85 },
  jovem: { nome: 'Jovem', emoji: '🎧', desc: 'Ritmo rápido, redes sociais e música. Puxa o público jovem.', publico: [0.8, 1.35, 0.95, 0.7], custo: 1 },
  premium: { nome: 'Premium', emoji: '💎', desc: 'Produção caprichada e convidados de peso. Mais caro, agrada adultos.', publico: [0.6, 1, 1.25, 1.05], custo: 1.3 },
};

/** Produtoras e distribuidoras que abastecem o mercado. */
export const PRODUTORAS_NPC = ['Estúdios Lumen', 'Aurora Filmes', 'Pipoca Produções', 'Atlântico Studios', 'Mandacaru Filmes', 'Neon Entretenimento', 'Rio Grande Pictures', 'Estrela Guia Produções', 'Cacau Animação', 'Sakura Distribuidora'];

export const RIVAIS = [
  { nome: 'Rede Aurora', cor: '#3aa0ff', tipo: 'aberta' as const },
  { nome: 'Canal Horizonte', cor: '#a46bff', tipo: 'aberta' as const },
  { nome: 'TV Cometa', cor: '#2fd3a3', tipo: 'aberta' as const },
];

export const EVENTOS = [
  { texto: 'Feriado nacional: mais gente em casa vendo TV hoje.', tv: 1.25 },
  { texto: 'Final do campeonato! Esporte em alta hoje.', tv: 1.1, genero: 'esporte' as GeneroId, bonus: 1.8 },
  { texto: 'Chuva forte no país inteiro: TVs ligadas o dia todo.', tv: 1.2 },
  { texto: 'Sol e calor: o público saiu de casa.', tv: 0.82 },
  { texto: 'Crise política: telejornais disparam na audiência.', tv: 1.05, genero: 'telejornal' as GeneroId, bonus: 1.6 },
  { texto: 'Dia das Crianças: desenhos com público em dobro.', tv: 1.05, genero: 'infantil' as GeneroId, bonus: 1.8 },
  { texto: 'Onda de filmes de terror nas redes sociais.', tv: 1, genero: 'terror' as GeneroId, bonus: 1.5 },
  { texto: 'Queda de energia em várias cidades.', tv: 0.85 },
];

// ---------- utilidades ----------
export const sortear = <T,>(lista: T[]): T => lista[Math.floor(Math.random() * lista.length)];
export const entre = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Qualidade com distribuição em sino (maioria entre 40 e 75) */
function sortearQualidade(minimo = 15, maximo = 97) {
  const r = (Math.random() + Math.random() + Math.random()) / 3;
  return Math.round(limitar(minimo + r * (maximo - minimo), minimo, maximo));
}

const arred = (v: number, passo = 1000) => Math.round(v / passo) * passo;

/** Gera um programa aleatório. O id precisa ser único (use o contador do estado). */
export function gerarPrograma(id: string, generoId?: GeneroId, opcoes: { qMin?: number; qMax?: number; fator?: number } = {}): Programa {
  const p = gerarBase(id, generoId, opcoes);
  p.preco = arred(p.preco * (opcoes.fator ?? 1), 1000);
  return p;
}

function gerarBase(id: string, generoId?: GeneroId, opcoes: { qMin?: number; qMax?: number } = {}): Programa {
  const g = generoId ? GENEROS[generoId] : sortear(LISTA_GENEROS);
  const qualidade = sortearQualidade(opcoes.qMin, opcoes.qMax);
  const ano = g.id === 'classico' ? entre(1965, 1995) : entre(1985, 2026);
  const novidade = Math.max(0.5, 0.7 + ((ano - 1985) / 41) * 0.6); // mais novo = mais caro
  const titulo = `${sortear(g.palavrasA)} ${sortear(g.palavrasB)}`;
  const classificacao = sortear(g.classificacao);
  const passo = g.duracao[1] - g.duracao[0] >= 20 ? 5 : 1;
  const duracao = g.duracao[0] + Math.round((entre(g.duracao[0], g.duracao[1]) - g.duracao[0]) / passo) * passo; // minutos

  if (g.formato === 'filme') {
    const exibicoes = entre(3, 6);
    const preco = arred((50000 + qualidade * qualidade * 80) * (exibicoes / 4) * novidade * (duracao < 70 ? 0.5 : 1), 5000);
    return { id, titulo, genero: g.id, formato: 'filme', qualidade, ano, duracao, episodios: 1, exibicoes, classificacao, preco };
  }
  if (g.formato === 'serie') {
    const episodios = g.id === 'novela' ? entre(30, 60) : g.id === 'minisserie' ? entre(5, 10) : g.id === 'classico' || g.id === 'anime' ? entre(26, 80) : entre(8, 26);
    const preco = arred(episodios * (6000 + qualidade * qualidade * 5) * novidade, 5000);
    return { id, titulo, genero: g.id, formato: 'serie', qualidade, ano, duracao, episodios, exibicoes: episodios, classificacao, preco };
  }
  // programa da casa: custo por exibição
  const preco = arred((3000 + qualidade * qualidade * 2) * (duracao / 60), 1000);
  return { id, titulo, genero: g.id, formato: 'casa', qualidade, ano: 2027, duracao, episodios: 0, exibicoes: -1, classificacao, preco };
}

export function dinheiro(v: number): string {
  const s = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${s}R$ ${(a / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`;
  if (a >= 1000) return `${s}R$ ${Math.round(a / 1000).toLocaleString('pt-BR')} mil`;
  return `${s}R$ ${Math.round(a)}`;
}

export const horaTexto = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Tecnologia de imagem de um programa: a definida na produção ou a da época (ano) e do orçamento (qualidade). */
export function techDe(p: Programa): 'SD' | 'HD' | '4K' | '8K' {
  if (p.tech) return p.tech;
  if (p.formato === 'casa') return p.qualidade >= 75 ? '4K' : 'HD';
  if (p.ano < 2000) return 'SD';
  if (p.ano < 2014) return 'HD';
  return p.qualidade >= 85 ? '8K' : p.qualidade >= 55 ? '4K' : 'HD';
}
export const TECH_FATOR = { SD: 0.92, HD: 1, '4K': 1.04, '8K': 1.07 } as const;
