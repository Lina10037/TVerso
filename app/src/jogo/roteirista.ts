// Fase 5 · Sala de roteiristas: o roteirista contratado escreve a partir de um briefing,
// a leitura crítica avalia qualquer roteiro (escrito por você ou por ele) e a temporada ganha um plano de episódios.
// Tudo é gerado pelo próprio jogo (sem serviço externo): o resultado depende do talento e da especialidade do roteirista.
import { GENEROS } from './dados';
import type { Talento } from './talentos';
import type { Producao } from './producao';
import type { GeneroId } from './tipos';

export type Tom = 'drama' | 'comedia' | 'suspense' | 'romance' | 'acao' | 'familia';
export type Ritmo = 'lento' | 'medio' | 'rapido';
export interface Briefing { tom: Tom; ritmo: Ritmo; cenas: number; gancho: boolean; foco: string[]; pedido: string }
export const TONS_ROTEIRO: Record<Tom, { nome: string; emoji: string }> = {
  drama: { nome: 'Drama', emoji: '🎭' }, comedia: { nome: 'Comédia', emoji: '😂' }, suspense: { nome: 'Suspense', emoji: '🕵️' },
  romance: { nome: 'Romance', emoji: '💞' }, acao: { nome: 'Ação', emoji: '💥' }, familia: { nome: 'Família', emoji: '👨‍👩‍👧' },
};
export const tomDoGenero = (g: GeneroId): Tom => (
  ['comedia', 'sitcom', 'humor', 'infantil', 'pre_escolar', 'infantil_live', 'classico'].includes(g) ? 'comedia'
    : ['policial', 'terror', 'suspense'].includes(g) ? 'suspense'
      : ['romance', 'dorama'].includes(g) ? 'romance'
        : ['acao', 'anime', 'ficcao', 'luta'].includes(g) ? 'acao'
          : ['animacao', 'educativo', 'bloco_infantil'].includes(g) ? 'familia' : 'drama');

function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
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

const ACOES: Record<Tom, string[]> = {
  drama: ['segura as lágrimas', 'olha a foto antiga por muito tempo', 'bate a porta e sai', 'senta no chão, sem forças', 'rasga a carta'],
  comedia: ['tropeça no tapete e finge que foi de propósito', 'derruba o bolo inteiro', 'se esconde atrás da cortina, mas os pés aparecem', 'faz uma dancinha constrangedora', 'troca as malas sem perceber'],
  suspense: ['ouve passos no andar de cima', 'percebe que a janela estava aberta', 'encontra um bilhete sem assinatura', 'vê um vulto no reflexo', 'apaga a luz e espera'],
  romance: ['ajeita o cabelo antes de abrir a porta', 'guarda a flor no livro', 'sorri sem perceber', 'hesita, quase diz alguma coisa', 'segura a mão por um segundo a mais'],
  acao: ['salta entre os telhados', 'desvia de um carro em alta velocidade', 'arromba a porta com o ombro', 'desarma a bomba com os dentes cerrados', 'some na multidão'],
  familia: ['arruma a mesa para todo mundo', 'abraça o irmão mais novo', 'esconde o presente atrás das costas', 'conta uma história antes de dormir', 'planta uma árvore no quintal'],
};
const FALAS: Record<Tom, string[]> = {
  drama: ['Eu passei a vida inteira esperando você dizer isso.', 'Não é justo. Nunca foi.', 'Você não sabe o que eu abri mão por essa família.', 'Às vezes ir embora é o único jeito de ficar inteiro.', 'Eu te perdoo. Mas não esqueço.', 'Me diz a verdade, pelo menos uma vez.'],
  comedia: ['Isso definitivamente não estava no plano.', 'Calma, eu tenho uma ideia. Uma ideia péssima, mas tenho.', 'Ninguém viu nada. Combinado?', 'Eu não sou desastrado, eu sou criativo.', 'Quem foi que convidou a sogra?', 'Finge que é normal!'],
  suspense: ['Você também ouviu isso?', 'Ele sabia que a gente vinha.', 'Não confia em ninguém nesta casa.', 'A chave sumiu de novo.', 'Tem alguém mentindo aqui. E não sou eu.', 'Olha a hora no relógio... parou.'],
  romance: ['Eu atravessei a cidade só para te ver.', 'Fica. Só esta noite.', 'Você sempre foi a minha melhor parte.', 'E se a gente tentasse de novo?', 'Eu guardei a sua carta por dez anos.', 'Não diz nada. Só fica.'],
  acao: ['Três minutos. Não temos mais que isso.', 'Abaixa!', 'Segura firme, eu vou pular.', 'Eles estão chegando pela esquerda!', 'Confia em mim pela última vez.', 'Acabou para você.'],
  familia: ['A gente é uma família. A gente dá um jeito.', 'Pai, posso te contar um segredo?', 'Ninguém fica para trás.', 'Isso é o melhor presente do mundo!', 'Vamos tentar juntos?', 'Eu tenho orgulho de você.'],
};

/** Escreve o roteiro de um episódio a partir do briefing. Talento do roteirista = cenas mais ricas e menos clichê. */
export function escreverRoteiro(p: Producao, r: Talento, b: Briefing, episodio = 1, titulo?: string): string {
  const rnd = aleatorio(semente(`${p.id}:${r.id}:${episodio}:${b.tom}:${b.ritmo}:${b.pedido}`));
  const esc = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const g = GENEROS[p.genero];
  const pers = p.personagens.filter((c) => c.nome.trim()).map((c) => c.nome.trim().toUpperCase());
  const nomes = pers.length >= 2 ? pers : [...pers, 'PROTAGONISTA', 'ANTAGONISTA'].slice(0, Math.max(2, pers.length));
  const foco = b.foco.map((f) => f.toUpperCase()).filter((f) => nomes.includes(f));
  const locais = p.cenarios.filter((c) => c.trim()).map((c) => c.toUpperCase());
  const lugares = locais.length ? locais : ['SALA', 'RUA', 'COZINHA', 'ESCRITÓRIO'];
  const extras = b.pedido.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 5);
  const bom = r.talento / 100;
  const falasPorCena = b.ritmo === 'rapido' ? 2 : b.ritmo === 'lento' ? 5 : 3;
  const tom = b.tom;
  const linhas = [
    (p.titulo || 'SEM TÍTULO').toUpperCase(),
    `${g.nome} · ${titulo ? `Episódio ${episodio}: ${titulo}` : `Episódio ${episodio}`} · ${p.duracao} min`,
    `Roteiro: ${r.nome} · tom ${TONS_ROTEIRO[tom].nome.toLowerCase()} · ritmo ${b.ritmo}`,
    '',
    `LOGLINE: ${p.logline || 'Uma história que vai prender o público do início ao fim.'}`,
    '',
  ];
  for (let i = 0; i < b.cenas; i++) {
    const ato = i < b.cenas / 4 ? 'ATO 1' : i < (b.cenas * 3) / 4 ? 'ATO 2' : 'ATO 3';
    if (i === 0 || (i === Math.ceil(b.cenas / 4)) || i === Math.ceil((b.cenas * 3) / 4)) linhas.push(`— ${ato} —`, '');
    const a = foco.length && rnd() < 0.6 ? esc(foco) : nomes[i % nomes.length];
    let bNome = nomes[(i + 1) % nomes.length];
    if (bNome === a) bNome = nomes[(i + 2) % nomes.length] || 'ALGUÉM';
    linhas.push(`CENA ${i + 1} — ${rnd() < 0.5 ? 'INT.' : 'EXT.'} ${esc(lugares)} — ${esc(['DIA', 'NOITE', 'AMANHECER', 'FIM DE TARDE'])}`);
    linhas.push(`${a} ${esc(ACOES[tom])}.${bom > 0.6 ? ` ${bNome} observa em silêncio.` : ''}`);
    // roteirista bom traz mais vozes, falas novas e o pedido do briefing; fraco repete clichês
    const terceiro = bom > 0.55 && rnd() < bom ? ['MÃE', 'DELEGADA', 'VIZINHO', 'ADVOGADA', 'AVÔ', 'CHEFE'][i % 6] : null;
    for (let k = 0; k < falasPorCena + (terceiro ? 1 : 0); k++) {
      const quem = terceiro && k === falasPorCena ? terceiro : k % 2 ? bNome : a;
      const extra = extras.length && rnd() < 0.4 ? ` ${esc(['E tem a ver com', 'Tudo gira em torno de', 'Não esquece:', 'Lembra de'])} ${esc(extras)}.` : '';
      const toque = rnd() < bom ? esc(['', ` ${k % 2 ? a : bNome}, me escuta.`, ' Agora.', ' E você sabe por quê.', ' Pela última vez.', ' Olha pra mim.']) : '';
      linhas.push(`${quem}: ${esc(FALAS[tom])}${toque}${extra}`);
    }
    if (bom > 0.45 && rnd() < bom) linhas.push(`(${esc(['A câmera fecha no rosto de ' + a + '.', 'Música sobe.', 'Silêncio pesado.', 'Corte seco.', 'Plano aberto: a cidade segue sem saber.'])})`);
    linhas.push('');
  }
  if (b.gancho) linhas.push(`GANCHO — ${nomes[0]} ${esc(['abre a porta e não acredita em quem está ali', 'recebe uma mensagem que muda tudo', 'descobre o nome escrito no envelope', 'ouve um tiro ao longe'])}.`, '(CONTINUA NO PRÓXIMO EPISÓDIO)');
  else linhas.push('FIM DO EPISÓDIO.');
  return linhas.join('\n');
}

export interface Leitura { nota: number; max: number; itens: { nome: string; pontos: number; max: number; comentario: string }[] }

/** Leitura crítica de qualquer roteiro: estrutura, diálogos, personagens, variedade e gancho (vale 35 pontos na nota da produção). */
export function lerCritico(texto: string, genero: GeneroId): Leitura {
  const ls = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const cenas = ls.filter((l) => /^(CENA\b|INT\.|EXT\.)/i.test(l) || /—\s*(INT|EXT)\./i.test(l)).length;
  const falas = ls.filter((l) => /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ .']{1,24}:\s*\S/.test(l));
  const quem = new Set(falas.map((l) => l.split(':')[0].trim()));
  const acoes = ls.length - cenas - falas.length;
  const unicas = new Set(falas.map((l) => l.split(':').slice(1).join(':').trim().toLowerCase())).size;
  const variedade = falas.length ? unicas / falas.length : 0;
  const atos = ls.filter((l) => /^—?\s*ATO\s/i.test(l)).length;
  const gancho = /(GANCHO|CONTINUA|\?)\W*$/i.test(ls.slice(-3).join(' ')) ? 1 : 0;
  const palavras = texto.split(/\s+/).filter(Boolean).length;
  const estrutura = Math.min(10, cenas * 1.1 + atos * 1.2);
  const dialogos = Math.min(10, falas.length * 0.45 * (0.4 + variedade * 0.6));
  const personagens = Math.min(7, quem.size * 1.6);
  const ritmo = Math.min(5, (acoes > 0 ? 2 : 0) + Math.min(3, palavras / 300));
  const ganchoPts = gancho ? 3 : 0;
  const g = GENEROS[genero];
  const itens = [
    { nome: 'Estrutura', pontos: Math.round(estrutura), max: 10, comentario: cenas < 3 ? 'Poucas cenas: escreva pelo menos 4 (use "CENA 1 — INT. LUGAR — DIA").' : atos ? 'Bem dividido em atos.' : `${cenas} cenas. Dividir em atos ajuda.` },
    { nome: 'Diálogos', pontos: Math.round(dialogos), max: 10, comentario: falas.length < 6 ? 'Poucas falas (use "NOME: fala").' : variedade < 0.6 ? 'Falas repetidas: varie mais.' : 'Diálogos variados.' },
    { nome: 'Personagens', pontos: Math.round(personagens), max: 7, comentario: quem.size < 2 ? 'Só um personagem fala.' : `${quem.size} personagens com voz.` },
    { nome: 'Ritmo e ação', pontos: Math.round(ritmo), max: 5, comentario: acoes ? 'Tem ação descrita entre as falas.' : 'Descreva o que acontece entre as falas.' },
    { nome: 'Gancho', pontos: ganchoPts, max: 3, comentario: gancho ? 'Termina com gancho: o público volta.' : g.formato === 'serie' ? 'Sem gancho no final.' : 'Final fechado.' },
  ];
  return { nota: itens.reduce((t, x) => t + x.pontos, 0), max: 35, itens };
}

export interface EpisodioPlano { n: number; titulo: string; resumo: string }
/** Plano da temporada: título e resumo de cada episódio (arco com virada no meio e final). */
export function planejarTemporada(p: Producao, r: Talento, b: Briefing): EpisodioPlano[] {
  const rnd = aleatorio(semente(`${p.id}:${r.id}:temporada:${b.tom}`));
  const esc = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const nomes = p.personagens.filter((c) => c.nome.trim()).map((c) => c.nome.trim());
  const a = nomes[0] || 'a protagonista';
  const bN = nomes[1] || 'o rival';
  const total = Math.min(30, Math.max(1, p.episodios));
  const titulosA = ['O Começo', 'Segredos', 'A Carta', 'Sem Volta', 'O Encontro', 'A Mentira', 'Fogo Cruzado', 'Tempestade', 'O Preço', 'Máscaras', 'A Escolha', 'Reencontro', 'Abismo', 'Verdades', 'Último Ato'];
  return Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    const fase = n === 1 ? 'inicio' : n === total ? 'final' : n === Math.ceil(total / 2) ? 'virada' : 'meio';
    const resumo = fase === 'inicio' ? `${a} entra na história e tudo muda quando cruza o caminho de ${bN}.`
      : fase === 'virada' ? `A grande virada: ${esc([`${bN} revela quem é de verdade`, `um segredo de ${a} vem à tona`, 'uma traição muda os lados'])}.`
        : fase === 'final' ? `Final da temporada: ${a} encara ${bN} e ${esc(['vence, mas perde algo', 'descobre a verdade', 'deixa um gancho para a próxima temporada'])}.`
          : `${esc([a, bN])} ${esc(['esconde uma pista', 'faz uma aliança inesperada', 'é posto à prova', 'quase desiste', 'descobre um aliado'])}.`;
    return { n, titulo: n === 1 ? 'Piloto' : fase === 'final' ? 'Final' : titulosA[(i + Math.floor(rnd() * 5)) % titulosA.length], resumo };
  });
}
