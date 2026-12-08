// Produções criadas pelos jogadores (função Produtora). Vale para single e multiplayer.
import { GENEROS, dinheiro } from './dados';
import type { GeneroId } from './tipos';
import { lerCritico } from './roteirista';
import { porId, type Especialidade, type Talento } from './talentos';

export type StatusProducao = 'rascunho' | 'piloto' | 'oferecida' | 'vendida';

export interface Personagem {
  id: string;
  nome: string;
  descricao: string;
  principal: boolean;
  atorId?: string; // talento contratado
}

export interface Producao {
  id: string;
  titulo: string;
  genero: GeneroId;
  logline: string;
  sinopse: string;
  classificacao: number;
  roteiro: string;
  roteiroAuto: boolean;
  roteiristaId?: string;
  /** briefing da sala de roteiristas */
  briefing?: import('./roteirista').Briefing;
  /** plano da temporada */
  temporada?: import('./roteirista').EpisodioPlano[];
  /** roteiros dos episódios depois do piloto (nº → texto) */
  roteiros?: Record<number, string>;
  diretorId?: string;
  personagens: Personagem[];
  cenarios: string[];
  duracao: number; // minutos por episódio
  episodios: number;
  efeitos: 1 | 2 | 3; // nível de efeitos/figurino/trilha
  locacoes: number; // dias de gravação externa por episódio
  imagem?: string; // pôster (data URL)
  status: StatusProducao;
  qualidade?: number; // definida ao produzir o piloto
  custoEpisodio?: number;
  criadoEm: number;
  // venda
  comprador?: string; // nome da emissora
  valorEpisodio?: number;
  programaId?: string; // programa criado na emissora compradora (single)
  audiencia?: { soma: number; n: number };
  /** cachês combinados em contraproposta (talento → R$ por episódio) */
  caches?: Record<string, number>;
}

/** Gênero do programa → especialidade que mais combina no elenco. */
export const ESPECIALIDADE_DO_GENERO: Record<GeneroId, Especialidade> = {
  telejornal: 'jornalismo', novela: 'romance', acao: 'acao', comedia: 'comedia', drama: 'drama', terror: 'terror',
  policial: 'policial', sitcom: 'comedia', infantil: 'infantil', reality: 'realidade', auditorio: 'realidade', esporte: 'jornalismo',
  documentario: 'jornalismo', talkshow: 'realidade', culinaria: 'realidade', ficcao: 'ficcao', minisserie: 'drama', humor: 'comedia',
  bloco_infantil: 'infantil', anime: 'ficcao', animacao: 'infantil', romance: 'romance', suspense: 'policial', teen: 'drama', dorama: 'romance',
  classico: 'comedia', game: 'realidade', variedades: 'realidade', revista: 'jornalismo', musical: 'realidade',
  pre_escolar: 'infantil', educativo: 'infantil', infantil_live: 'infantil', policialesco: 'jornalismo', debate: 'jornalismo', rural: 'jornalismo', religioso: 'realidade', luta: 'acao',
};

export function novaProducao(id: string, genero: GeneroId = 'drama'): Producao {
  const g = GENEROS[genero];
  return {
    id, titulo: '', genero, logline: '', sinopse: '', classificacao: g.classificacao[0], roteiro: '', roteiroAuto: false,
    personagens: [
      { id: `${id}-c1`, nome: '', descricao: '', principal: true },
      { id: `${id}-c2`, nome: '', descricao: '', principal: true },
    ],
    cenarios: [''], duracao: g.duracao[0], episodios: g.formato === 'filme' ? 1 : g.formato === 'casa' ? 10 : 10,
    efeitos: 1, locacoes: 0, status: 'rascunho', criadoEm: Date.now(),
  };
}

export const palavras = (texto: string) => (texto.trim() ? texto.trim().split(/\s+/).length : 0);

/** Custo de produção de um episódio (cachês + produção). */
export function custoEpisodio(p: Producao) {
  const cache = (id?: string) => (id ? p.caches?.[id] ?? porId(id)?.cache ?? 0 : 0);
  const elenco = p.personagens.reduce((t, c) => t + cache(c.atorId), 0);
  const equipe = cache(p.diretorId) + (p.roteiroAuto ? cache(p.roteiristaId) : 0);
  const producao = p.duracao * 2500 + p.cenarios.filter((c) => c.trim()).length * 12000 + [0, 20000, 70000, 160000][p.efeitos] + p.locacoes * 30000;
  return Math.round((elenco + equipe + producao) / 1000) * 1000;
}

export interface Avaliacao {
  qualidade: number;
  partes: { nome: string; pontos: number; max: number; dica: string }[];
}

/** Nota técnica da produção (0–100). Os críticos avaliam o roteiro e estes dados. */
export function avaliar(p: Producao): Avaliacao {
  const esp = ESPECIALIDADE_DO_GENERO[p.genero];
  const roteirista = p.roteiristaId ? porId(p.roteiristaId) : null;
  const leitura = lerCritico(p.roteiro, p.genero);
  // a leitura crítica avalia o texto; um roteirista talentoso ainda dá um toque a mais
  const ptsRoteiro = Math.min(35, Math.round(leitura.nota * (p.roteiroAuto && roteirista ? 0.85 + roteirista.talento / 400 : 1)));
  const completo = [p.titulo.trim(), p.logline.trim(), palavras(p.sinopse) >= 25, p.cenarios.some((c) => c.trim()), p.personagens.filter((c) => c.nome.trim() && c.descricao.trim()).length >= 2].filter(Boolean).length;
  const ptsFicha = completo * 2;

  const atores = p.personagens.map((c) => (c.atorId ? porId(c.atorId) : null)).filter(Boolean) as Talento[];
  const encaixe = (t: Talento) => t.talento * (t.especialidades.includes(esp) ? 1 : 0.8);
  const ptsElenco = atores.length ? Math.round((atores.reduce((s, t) => s + encaixe(t), 0) / atores.length / 100) * 25 * Math.min(1, atores.length / Math.max(1, p.personagens.length))) : 0;
  const diretor = p.diretorId ? porId(p.diretorId) : null;
  const ptsDiretor = diretor ? Math.round((encaixe(diretor) / 100) * 15) : 0;
  const ptsProducao = [0, 3, 7, 10][p.efeitos] - (p.locacoes > 0 ? 0 : 1) + Math.min(2, p.cenarios.filter((c) => c.trim()).length - 1);
  const fama = atores.length ? atores.reduce((s, t) => s + t.fama, 0) / atores.length : 0;
  const ptsFama = Math.round((fama / 100) * 5);

  const partes = [
    { nome: 'Roteiro', pontos: ptsRoteiro, max: 35, dica: `Leitura crítica: ${leitura.itens.map((x) => `${x.nome} ${x.pontos}/${x.max}`).join(' · ')}` },
    { nome: 'Ficha completa', pontos: ptsFicha, max: 10, dica: 'Título, logline, sinopse (25+ palavras), cenários e 2+ personagens descritos.' },
    { nome: 'Elenco', pontos: ptsElenco, max: 25, dica: `Talento e especialidade (${esp}) dos atores, com todos os papéis preenchidos.` },
    { nome: 'Direção', pontos: ptsDiretor, max: 15, dica: 'Talento do diretor e se ele combina com o gênero.' },
    { nome: 'Produção', pontos: Math.max(0, ptsProducao), max: 10, dica: 'Efeitos, cenários e gravações externas.' },
    { nome: 'Estrelas', pontos: ptsFama, max: 5, dica: 'Elenco famoso atrai público.' },
  ];
  const qualidade = Math.max(5, Math.min(98, partes.reduce((s, x) => s + x.pontos, 0)));
  return { qualidade, partes };
}

/** Resposta de um talento: aceita, recusa ou faz contraproposta (pede um cachê maior). Depende do prestígio da empresa. */
export function respostaTalento(t: Talento, prestigio: number): { aceita: boolean; motivo: string; contra?: number } {
  const exige = t.fama * 0.75; // estrelas exigem empresas de prestígio
  const falta = exige - 15 - prestigio;
  if (falta > 15) {
    return { aceita: false, motivo: `${t.nome} recusou: só trabalha com empresas de mais prestígio (precisa de ~${Math.round(exige - 15)}, você tem ${Math.round(prestigio)}).` };
  }
  if (falta > 0 || (t.fama >= 60 && prestigio < t.fama)) {
    // quase lá: aceita, mas cobrando mais
    const contra = Math.round((t.cache * (1.25 + Math.max(0, falta) / 30)) / 500) * 500;
    return { aceita: false, contra, motivo: `${t.nome} fez uma contraproposta: ${dinheiro(contra)} por episódio (o cachê normal é ${dinheiro(t.cache)}).` };
  }
  return { aceita: true, motivo: `${t.nome} aceitou o papel por ${dinheiro(t.cache)} por episódio.` };
}

/** Roteiro gerado automaticamente pelo roteirista contratado (estilo e tamanho dependem do talento). */
export function gerarRoteiro(p: Producao, roteirista: Talento): string {
  const g = GENEROS[p.genero];
  const pers = p.personagens.filter((c) => c.nome.trim());
  const nomes = pers.length ? pers.map((c) => c.nome.trim()) : ['PROTAGONISTA', 'ANTAGONISTA'];
  const cenarios = p.cenarios.filter((c) => c.trim());
  const locais = cenarios.length ? cenarios : ['SALA', 'RUA'];
  const cenas = 4 + Math.round(roteirista.talento / 20);
  const tom: Record<string, string[]> = {
    comedia: ['tropeça e quase derruba tudo', 'faz uma piada fora de hora', 'tenta disfarçar a confusão'],
    terror: ['ouve um barulho vindo do escuro', 'percebe que a porta estava aberta', 'sente que não está sozinho'],
    acao: ['corre contra o tempo', 'encara o perigo de frente', 'escapa por um triz'],
    romance: ['troca um olhar demorado', 'guarda um segredo do coração', 'hesita antes de confessar'],
    policial: ['encontra uma nova pista', 'interroga o suspeito', 'liga os fatos do caso'],
    padrao: ['revela uma verdade importante', 'toma uma decisão difícil', 'é surpreendido pelo inesperado'],
  };
  const esp = ESPECIALIDADE_DO_GENERO[p.genero];
  const acoes = tom[esp] || tom.padrao;
  const linhas: string[] = [
    `${(p.titulo || 'SEM TÍTULO').toUpperCase()}`,
    `${g.nome} · Episódio piloto · ${p.duracao} min`,
    `Roteiro: ${roteirista.nome}`,
    '',
    `LOGLINE: ${p.logline || 'Uma história que vai prender o público do início ao fim.'}`,
    '',
  ];
  for (let i = 0; i < cenas; i++) {
    const local = locais[i % locais.length].toUpperCase();
    const a = nomes[i % nomes.length].toUpperCase();
    const b = nomes[(i + 1) % nomes.length].toUpperCase();
    const periodo = i % 3 === 2 ? 'NOITE' : 'DIA';
    linhas.push(`CENA ${i + 1} — ${i % 2 ? 'EXT.' : 'INT.'} ${local} — ${periodo}`);
    linhas.push(`${a} ${acoes[i % acoes.length]}. ${b} observa, desconfiado.`);
    linhas.push(`${a}: Eu não posso mais fingir que nada aconteceu.`);
    linhas.push(`${b}: Então diga. Agora.`);
    if (roteirista.talento > 60) linhas.push(`(Pausa. A tensão cresce. ${i === cenas - 1 ? 'Corte seco para o gancho do próximo episódio.' : 'A câmera fecha no rosto de ' + a + '.'})`);
    linhas.push('');
  }
  if (p.sinopse.trim()) linhas.push(`NOTA DO ROTEIRISTA: a história segue a sinopse — ${p.sinopse.trim()}`);
  return linhas.join('\n');
}

export const NOME_STATUS: Record<StatusProducao, string> = {
  rascunho: 'Rascunho', piloto: 'Piloto pronto', oferecida: 'À venda', vendida: 'Vendida',
};
