// Tipos do motor de simulação do TVerso.

/** Públicos: 0 infantil, 1 jovem, 2 adulto, 3 sênior */
export type Publico = [number, number, number, number];

export type Formato = 'filme' | 'serie' | 'casa';

export type GeneroId =
  | 'telejornal' | 'novela' | 'acao' | 'comedia' | 'drama' | 'terror' | 'policial' | 'sitcom'
  | 'infantil' | 'reality' | 'auditorio' | 'esporte' | 'documentario' | 'talkshow' | 'culinaria'
  | 'ficcao' | 'minisserie' | 'humor'
  | 'bloco_infantil' | 'anime' | 'animacao' | 'romance' | 'suspense' | 'teen' | 'dorama' | 'classico'
  | 'game' | 'variedades' | 'revista' | 'musical'
  | 'pre_escolar' | 'educativo' | 'infantil_live' | 'policialesco' | 'debate' | 'rural' | 'religioso' | 'luta';

/** Público-alvo de um canal fechado (TV aberta é sempre livre). */
export type PublicoCanal = 'livre' | 'infantil' | 'adolescente' | 'adulto' | 'nostalgico';

export interface Genero {
  id: GeneroId;
  nome: string;
  emoji: string;
  formato: Formato;
  afinidade: Publico;
  horasBoas: number[];
  duracao: [number, number]; // minutos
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
  duracao: number; // minutos
  episodios: number; // série: total; filme: 1; casa: 0 (contínuo)
  exibicoes: number; // licença: nº de exibições; casa: -1 (ilimitado)
  classificacao: number; // 0 (livre), 10, 12, 14, 16, 18
  preco: number; // filme/série: licença; casa: custo por exibição
  producaoId?: string; // criado por uma produtora do jogador
  premios?: number; // troféus do Tapete Vermelho
  /** produtora/distribuidora que lançou no mercado */
  fonte?: string;
  /** tecnologia de imagem da produção */
  tech?: 'SD' | 'HD' | '4K' | '8K';
  /** filmes: dia (absoluto) do lançamento; antes disso só por encomenda de pré-estreia */
  lancamento?: number;
}

export interface ItemAcervo {
  programaId: string;
  restantes: number; // -1 = ilimitado
  episodio: number; // próximo episódio (séries)
  frescor: number; // 0–1
  exibidos: number;
  /** licença com royalty: valor pago a cada exibição */
  royalty?: number;
  /** quem recebe o royalty (id do canal); sem: a distribuidora */
  royaltyPara?: string;
  /** encomenda de pré-estreia: chega no dia do lançamento */
  aguardando?: number;
  /** a primeira exibição é estreia exclusiva */
  estreia?: boolean;
  /** contrato de licença que dá direito a exibir */
  contrato?: string;
  /** exclusividade na região (+5% de público) */
  exclusivo?: boolean;
  /** programa da casa (também formato licenciado): apresentador escolhido por quem exibe */
  apresentador?: string;
  /** cachê combinado com o apresentador (por exibição) */
  apresentadorCache?: number;
  /** programa da casa: tipo de conteúdo escolhido por quem exibe */
  tom?: TomConteudo;
}

export type TomConteudo = 'familia' | 'popular' | 'jovem' | 'premium';

/** Programa da emissora do jogador licenciado para outra emissora. */
export interface Licenca { id: string; programaId: string; canal: string; canalNome: string; taxa: number; royalty: number; exibicoes: number; feitas: number; recebido: number; dia: number }

/** Intervalo comercial dentro de um programa: pausa no minuto `apos` do conteúdo e passa os anúncios. */
export interface Intervalo {
  apos: number;
  anuncios: string[]; // ids do catálogo de anúncios (cada um é um bloco)
}

/** Espaço de uma hora na grade: um programa (com seus intervalos) ou uma hora de anúncios em blocos. */
export type Slot =
  | { tipo: 'programa'; p: string; intervalos: Intervalo[]; /** episódio fixo (sem: segue a sequência) */ ep?: number; /** episódios seguidos (sessão dupla, maratona) */ eps?: number;
    /** pauta: notícias (do dia `dia`), quadros + convidado ou desenhos do bloco infantil */ pauta?: { dia?: number; itens: string[] };
    /** emissora de outro jogador: efeito da pauta já calculado */ fator?: number }
  | { tipo: 'anuncios'; anuncios: string[] };

/** (versão 3, usado só para converter saves antigos)
 *  Item da grade: um programa, um intervalo comercial ou programação local (preenchimento).
 *  Os itens de um dia são contínuos a partir das 00:00: cada um começa quando o anterior termina. */
export interface ItemGrade {
  id: string;
  tipo: 'prog' | 'intervalo' | 'local';
  p?: string; // programaId (tipo prog)
  dur: number; // minutos (no tipo prog é sempre a duração do programa)
}

export type TipoEmissora = 'aberta' | 'cabo' | 'dupla';

export type FaixaId = 'madrugada' | 'manha' | 'tarde' | 'nobre' | 'noite';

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
  /** elenco fixo contratado pela emissora (fase 3) */
  contratados?: { talento: string; salario: number; desde: number }[];
  /** emissora de outro jogador (multiplayer): só a grade publicada, sem decisões locais */
  remoto?: boolean;
  /** operadora de cabo onde o canal é transmitido */
  operadora?: string;
  /** público-alvo (só canais a cabo escolhem; aberta = livre) */
  publico?: PublicoCanal;
  /** dono (usuário) no multiplayer */
  donoNome?: string;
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
  grade: (Slot | null)[][]; // [dia da semana 0–6][hora 0–23]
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
  modo: 'single' | 'multi' | 'rede';
  regiao: string;
  pop: number; // milhões de telespectadores na região
  dia: number; // data real (dias desde 01/01/1970, no fuso da região)
  minuto: number; // minuto do dia já processado (0–1439)
  hora: number; // hora atual (derivada de minuto)
  semanaInicio: number; // segunda-feira da semana em que o jogo começou
  velocidade?: number; // obsoleto: o tempo agora é real
  canais: Canal[];
  programas: Record<string, Programa>;
  mercado: string[];
  ofertas: Contrato[];
  /** audiência média de cada hora de hoje: [hora 0–23] → canalId → pontos */
  audHoje: (Record<string, number> | null)[];
  /** audiência no minuto atual */
  audAgora: Record<string, number>;
  /** acumulador da hora corrente */
  acumHora: { soma: Record<string, number>; n: number };
  audOntem: (Record<string, number> | null)[];
  historico: SemanaResumo[];
  noticias: Noticia[];
  evento: Evento | null;
  falido: boolean;
  seq: number;
  /** rede social do single player (posts dos robôs e do jogador) */
  social?: Post[];
  /** função Produtora no single */
  produtora?: ProdutoraSingle;
  producoes?: import('./producao').Producao[];
  /** Audiência do mês corrente (para a premiação) */
  mes?: import('./premios').MesCorrente;
  /** Cerimônias do Tapete Vermelho (mais recente primeiro) */
  premios?: import('./premios').Cerimonia[];
  /** Mês da cerimônia que o jogador ainda não assistiu */
  cerimoniaNova?: string;
  /** Produções do estúdio próprio da emissora do jogador (fase 4) */
  estudio?: import('./producao').Producao[];
  /** Multiplayer: emissora no servidor e caixa confirmado por ele */
  /** laboratório de pesquisa */
  pesquisa?: { nivel: number; pesquisadores: number; atual?: { id: string; pontos: number }; feitas: string[] };
  /** jornalismo: plantão ativo, matérias da equipe e plantão no ar */
  redacao?: { ativo: import('./plantao').Plantao | null; materias: import('./plantao').MateriaExclusiva[]; noArAte?: number; furos: number; ignorado?: string };
  /** operadoras de cabo e plataformas de streaming da região */
  /** operadoras que recusaram a proposta da emissora: id → dia em que pode tentar de novo */
  recusasCabo?: Record<string, number>;
  redes?: import('./redes').Rede[];
  /** chamadas dos programas exibidas hoje */
  chamadas?: { dia: number; n: Record<string, number> };
  /** contratos de licença (folhas assinadas) */
  contratosLic?: import('./contratos').ContratoLicenca[];
  /** pilotos das produtoras à venda */
  pilotos?: import('./contratos').PilotoNPC[];
  /** licenças dos seus programas para outras emissoras */
  licencas?: Licenca[];
  online?: { id: string; caixaBase: number; importados?: string[] };
  ofertasProd?: OfertaProducao[];
}

export interface ProdutoraSingle {
  nome: string;
  cor: string;
  logo?: string;
  caixa: number;
  prestigio: number;
  fin: Record<string, number>;
}

export interface OfertaProducao {
  id: string;
  producaoId: string;
  canalId: string;
  canalNome: string;
  valorEpisodio: number;
  expiraDia: number;
}
