// Definição das 4 funções do jogo e do menu de cada uma.
// "fase" indica em qual fase do roadmap (docs/10-roadmap.md) a seção será construída.

export type FuncaoId = 'rede' | 'produtora' | 'critico' | 'espectador' | 'programadora' | 'operadora' | 'streaming';

export interface ItemMenu {
  slug: string;
  nome: string;
  icone: string;
  fase: number;
  descricao: string;
}

export interface Funcao {
  id: FuncaoId;
  nome: string;
  titulo: string;
  icone: string;
  cor: string;
  resumo: string;
  breve?: boolean;
  recursos: string[];
  indicadores: { nome: string; valor: string }[];
  menu: ItemMenu[];
}

export const MENU_COMUM: ItemMenu[] = [
  { slug: 'noticias', nome: 'Notícias', icone: '📰', fase: 10, descricao: 'Portal de notícias, artigos de opinião e entrevistas do mundo TVerso.' },
  { slug: 'tapete-vermelho', nome: 'Tapete Vermelho', icone: '🎖️', fase: 14, descricao: 'Premiação mensal: troféus para programas, talentos e a emissora do mês.' },
  { slug: 'ranking', nome: 'Ranking', icone: '🏆', fase: 9, descricao: 'Ranking de audiência, emissoras, produções e críticos.' },
  { slug: 'perfil', nome: 'Perfil', icone: '👤', fase: 2, descricao: 'Seus dados, prestígio, histórico e troca de função.' },
];

export const FUNCOES: Record<FuncaoId, Funcao> = {
  rede: {
    id: 'rede',
    nome: 'CEO da Rede',
    titulo: 'Sua emissora',
    icone: '🏢',
    cor: '#2f7bff',
    resumo: 'Crie sua emissora aberta ou a cabo, monte a grade e dispute audiência e prestígio.',
    recursos: ['TV aberta ou a cabo', 'Programas originais', 'Compra de programas de produtoras', 'Filmes, séries e documentários licenciados', 'Grade semanal', 'Gestão financeira'],
    indicadores: [
      { nome: 'Caixa', valor: 'R$ —' },
      { nome: 'Audiência', valor: '— pts' },
      { nome: 'Prestígio', valor: '—' },
    ],
    menu: [
      { slug: 'grade', nome: 'Grade semanal', icone: '📅', fase: 1, descricao: 'Monte a programação de cada dia, hora a hora.' },
      { slug: 'mercado', nome: 'Mercado e acervo', icone: '🛒', fase: 1, descricao: 'Compre filmes, séries e novelas, contrate programas da casa e veja seu acervo.' },
      { slug: 'publicidade', nome: 'Publicidade', icone: '🤝', fase: 1, descricao: 'Intervalos comerciais e contratos com anunciantes.' },
      { slug: 'audiencia', nome: 'Audiência', icone: '📈', fase: 1, descricao: 'Audiência hora a hora contra as emissoras rivais.' },
      { slug: 'financas', nome: 'Finanças', icone: '💰', fase: 1, descricao: 'Caixa, receitas, custos, antenas e empréstimos.' },
      { slug: 'pilotos', nome: 'Pilotos de produtoras', icone: '🎬', fase: 6, descricao: 'Avalie pilotos das produtoras, negocie e feche contratos.' },
      { slug: 'contratos', nome: 'Contratos', icone: '📜', fase: 6, descricao: 'Folhas dos contratos de licença: validade, direitos, renovação.' },
      { slug: 'estudio', nome: 'Estúdio próprio', icone: '🎥', fase: 4, descricao: 'Desenvolva programas originais da sua emissora, com roteiro.' },
      { slug: 'talentos', nome: 'Talentos', icone: '⭐', fase: 3, descricao: 'Contrate apresentadores, diretores e elenco fixo.' },
      { slug: 'redacao', nome: 'Redação', icone: '📰', fase: 4, descricao: 'Plantões, equipes de reportagem e matérias exclusivas.' },
      { slug: 'laboratorio', nome: 'Laboratório', icone: '🔬', fase: 12, descricao: 'Pesquise tecnologias: câmeras, sinal, nicho, áudio e mais.' },
    ],
  },
  produtora: {
    id: 'produtora',
    nome: 'Produtora',
    titulo: 'Sua produtora',
    icone: '🎬',
    cor: '#f5c451',
    resumo: 'Crie os programas que você sempre sonhou e negocie com as emissoras.',
    recursos: ['Mais de 20 tipos de programa', 'Roteiro próprio ou roteirista com IA', 'Orçamento de produção', 'Seleção de elenco com filtros', 'Episódio piloto', 'Negociação com emissoras'],
    indicadores: [
      { nome: 'Caixa', valor: 'R$ —' },
      { nome: 'Produções', valor: '0' },
      { nome: 'Prestígio', valor: '—' },
    ],
    menu: [
      { slug: 'nova', nome: 'Nova produção', icone: '➕', fase: 4, descricao: 'Assistente passo a passo: ideia, roteiro, ficha técnica, elenco, orçamento e piloto.' },
      { slug: 'producoes', nome: 'Minhas produções', icone: '🎞️', fase: 4, descricao: 'Todas as suas produções e o status de cada uma.' },
      { slug: 'roteirista', nome: 'Roteirista IA', icone: '✨', fase: 5, descricao: 'Contrate um roteirista e gere o roteiro com IA a partir da sua ideia.' },
      { slug: 'elenco', nome: 'Elenco e equipe', icone: '🎭', fase: 3, descricao: 'Busque atores, diretores e produtores com filtros.' },
      { slug: 'pitches', nome: 'Pitches', icone: '📣', fase: 6, descricao: 'Apresente suas ideias à comunidade e receba feedback.' },
      { slug: 'negociacoes', nome: 'Negociações', icone: '🤝', fase: 6, descricao: 'Propostas das emissoras, contrapropostas e encomendas.' },
      { slug: 'contratos', nome: 'Contratos', icone: '📜', fase: 6, descricao: 'Folhas dos contratos de venda e licença: validade, direitos, renovação.' },
      { slug: 'financas', nome: 'Finanças', icone: '💰', fase: 9, descricao: 'Receitas, cachês, custos de produção e resultado.' },
    ],
  },
  critico: {
    id: 'critico',
    nome: 'Crítico',
    titulo: 'Sua coluna',
    icone: '✍️',
    cor: '#7c8cff',
    resumo: 'Avalie roteiros, escreva notícias, entreviste profissionais e dispute prestígio.',
    recursos: ['Avaliação de produções por critério', 'Feedback em pitches', 'Notícias e artigos de opinião', 'Entrevistas com redes e produtoras', 'Análise de audiência'],
    indicadores: [
      { nome: 'Influência', valor: '—' },
      { nome: 'Críticas', valor: '0' },
      { nome: 'Prestígio', valor: '—' },
    ],
    menu: [
      { slug: 'avaliar', nome: 'Avaliar produções', icone: '📝', fase: 8, descricao: 'Leia roteiros e dados das produções lançadas e dê sua nota por critério.' },
      { slug: 'pitches', nome: 'Pitches', icone: '📣', fase: 6, descricao: 'Dê feedback às ideias antes de serem vendidas.' },
      { slug: 'escrever', nome: 'Escrever matéria', icone: '🖋️', fase: 10, descricao: 'Notícias e artigos de opinião para o portal.' },
      { slug: 'entrevistas', nome: 'Entrevistas', icone: '🎙️', fase: 10, descricao: 'Envie perguntas a redes e produtoras e publique as respostas.' },
      { slug: 'audiencia', nome: 'Audiência', icone: '📈', fase: 9, descricao: 'Relatórios completos de audiência de todas as emissoras.' },
    ],
  },
  espectador: {
    id: 'espectador',
    nome: 'Telespectador',
    titulo: 'Seu sofá',
    icone: '🛋️',
    cor: '#3ddc97',
    resumo: 'Vote nos seus programas favoritos e ganhe prêmios. Pode mudar de função depois.',
    recursos: ['Votar nos programas favoritos', 'Dar feedback', 'Prêmios por votar regularmente', 'Trocar de função no futuro'],
    indicadores: [
      { nome: 'Votos na semana', valor: '0 / 10' },
      { nome: 'Sequência', valor: '0 sem.' },
      { nome: 'Fichas', valor: '0' },
    ],
    menu: [
      { slug: 'programacao', nome: 'Programação', icone: '📺', fase: 7, descricao: 'O que está passando em cada emissora nesta semana.' },
      { slug: 'votar', nome: 'Votar', icone: '🗳️', fase: 8, descricao: 'Leia as produções e vote nas suas favoritas.' },
      { slug: 'favoritos', nome: 'Favoritos', icone: '❤️', fase: 8, descricao: 'Os programas que você acompanha.' },
      { slug: 'premios', nome: 'Prêmios', icone: '🎁', fase: 10, descricao: 'Sua sequência de votos, fichas e recompensas.' },
    ],
  },
  programadora: {
    id: 'programadora', nome: 'Executivo de Rede', titulo: 'Sua programadora', icone: '📦', cor: '#ff8a3d', breve: true,
    resumo: 'Comande um grupo de canais fechados (filmes, esportes, notícias) e negocie com as operadoras.',
    recursos: ['Criar canais temáticos', 'Aceitar canais de terceiros e afiliados', 'Grade de cada canal', 'Negociar entrada nos pacotes'],
    indicadores: [], menu: [],
  },
  operadora: {
    id: 'operadora', nome: 'Headend (Operadora)', titulo: 'Sua operadora', icone: '🛰️', cor: '#00b8d9',
    resumo: 'Leve os canais fechados até as casas: rede de cabos, técnicos, atendimento, pacote e preço. Se a rede cai, os canais caem.',
    recursos: ['Pacote de canais', 'Preço da mensalidade', 'Técnicos e atendentes', 'Chamados e avaliações', 'Falhas na rede e emergência', 'Pesquisa e expansão'],
    indicadores: [], menu: [],
  },
  streaming: {
    id: 'streaming', nome: 'Streaming', titulo: 'Sua plataforma', icone: '▶️', cor: '#e84393',
    resumo: 'Crie uma plataforma de streaming: catálogo, originais, servidores, suporte e assinaturas.',
    recursos: ['Catálogo licenciado', 'Produções originais', 'Assinaturas e anúncios', 'Emissoras podem migrar'],
    indicadores: [], menu: [],
  },
};

export const ORDEM_FUNCOES: FuncaoId[] = ['rede', 'produtora', 'critico', 'espectador', 'programadora', 'operadora', 'streaming'];
