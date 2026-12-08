// Roteiros: como o jogo não tem vídeo, cada programa "passa" pelo roteiro.
// - Produções do jogador (estúdio ou produtora): o roteiro que ele escreveu (ou o roteirista gerou).
// - Os outros programas: roteiro gerado pelo "roteirista IA" do jogo (sempre o mesmo para o mesmo episódio).
// - Telejornal: cada matéria tem foto e roteiro do repórter (cabeça, off, sonora e nota pé).
// A TV mostra as falas e o cenário como legenda; a crítica e o público reagem ao conteúdo.
import { GENEROS } from './dados';
import { elencoDe } from './premios';
import { talento } from './talentos';
import type { Estado, GeneroId, Programa } from './tipos';
import type { Materia } from './pauta';

export interface Linha { tipo: 'cena' | 'fala' | 'acao'; texto: string; quem?: string }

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

/** Lê um roteiro escrito pelo jogador: CENA/INT./EXT. viram cenário, "NOME: fala" vira diálogo. */
export function lerRoteiro(texto: string): Linha[] {
  const linhas: Linha[] = [];
  for (const bruta of texto.split('\n')) {
    const l = bruta.trim();
    if (!l) continue;
    if (/^(CENA\b|INT\.|EXT\.|INT\/EXT)/i.test(l)) { linhas.push({ tipo: 'cena', texto: l.replace(/^CENA\s*\d*\s*[—-]?\s*/i, '') || l }); continue; }
    const m = l.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ .']{1,24}):\s*(.+)$/);
    if (m) { linhas.push({ tipo: 'fala', quem: m[1].trim(), texto: m[2] }); continue; }
    linhas.push({ tipo: 'acao', texto: l.replace(/^\((.*)\)$/, '$1') });
  }
  return linhas.slice(0, 400);
}

// ---------- roteirista IA (procedural) ----------
const LOCAIS: Partial<Record<GeneroId, string[]>> = {
  novela: ['MANSÃO DOS ALBUQUERQUE', 'COZINHA DA FAZENDA', 'IGREJA DA VILA', 'ESCRITÓRIO DA EMPRESA', 'PRAIA'],
  policial: ['DELEGACIA', 'BECO DO CENTRO', 'SALA DE INTERROGATÓRIO', 'CARRO DE POLÍCIA', 'LABORATÓRIO DE PERÍCIA'],
  acao: ['TERRAÇO DO PRÉDIO', 'ESTRADA DESERTA', 'PORTO', 'HELICÓPTERO', 'ARMAZÉM ABANDONADO'],
  terror: ['PORÃO', 'CORREDOR ESCURO', 'FLORESTA', 'QUARTO DA CRIANÇA', 'CEMITÉRIO'],
  comedia: ['FESTA DE CASAMENTO', 'APARTAMENTO 302', 'SUPERMERCADO', 'ESCRITÓRIO', 'CHURRASCO DE DOMINGO'],
  sitcom: ['SALA DO APARTAMENTO', 'COZINHA', 'BAR DA ESQUINA', 'ESCADA DO PRÉDIO'],
  ficcao: ['PONTE DA NAVE', 'ESTAÇÃO ORBITAL', 'LABORATÓRIO', 'PLANETA DESCONHECIDO'],
  drama: ['HOSPITAL', 'CASA DA FAMÍLIA', 'RODOVIÁRIA', 'TRIBUNAL'],
  romance: ['CAFÉ DA ESQUINA', 'AEROPORTO', 'PRAIA AO PÔR DO SOL', 'LIVRARIA'],
  suspense: ['APARTAMENTO VAZIO', 'ESTACIONAMENTO', 'ESCRITÓRIO DO ADVOGADO', 'TREM NOTURNO'],
  teen: ['PÁTIO DO COLÉGIO', 'QUADRA', 'QUARTO DA PROTAGONISTA', 'SHOPPING'],
  dorama: ['CAFETERIA EM SEUL', 'ESCRITÓRIO DA EMPRESA', 'TELHADO', 'PONTO DE ÔNIBUS'],
  infantil: ['FLORESTA ENCANTADA', 'CASA DA ÁRVORE', 'ESCOLA', 'NAVE DE PAPELÃO'],
  pre_escolar: ['JARDIM', 'QUARTO DE BRINQUEDOS', 'FAZENDINHA'],
  anime: ['ACADEMIA DE HERÓIS', 'CIDADE NEON', 'TEMPLO NA MONTANHA', 'ARENA'],
};
const FALAS: Record<string, string[]> = {
  novela: ['Você nunca me amou de verdade!', 'Essa herança é minha por direito.', 'Eu sei o que você fez naquela noite.', 'Não vou permitir esse casamento!', 'Mãe... eu preciso te contar uma coisa.'],
  policial: ['A perícia achou uma digital.', 'Onde você estava às dez da noite?', 'Esse caso tá ligado ao outro.', 'Pede reforço, agora!', 'O suspeito fugiu pelos fundos.'],
  acao: ['Abaixa!', 'Temos três minutos antes da explosão.', 'Confia em mim, eu sei pilotar isso.', 'Eles estão chegando pela esquerda!', 'Acabou pra você.'],
  terror: ['Você ouviu isso?', 'Não abre essa porta...', 'Tem alguém aqui com a gente.', 'As luzes... apagaram de novo.', 'Corre!'],
  comedia: ['Isso não estava no plano!', 'Calma, eu tenho uma ideia. Uma ideia péssima, mas tenho.', 'Quem trouxe o bolo errado?', 'Finge que é normal.', 'Eu disse ESQUERDA!'],
  romance: ['Eu atravessei o país pra te ver.', 'Fica. Só essa noite.', 'Você sempre foi você.', 'E se a gente tentasse de novo?'],
  ficcao: ['Os sensores detectaram vida.', 'Isso viola as leis da física!', 'Motores em potência máxima.', 'Não somos os primeiros aqui.'],
  infantil: ['Vamos lá, turma!', 'Que aventura incrível!', 'Juntos a gente consegue!', 'Olha, um arco-íris!'],
  reality: ['Eu vim pra ganhar esse prêmio!', 'Ele tá jogando sujo, todo mundo viu.', 'Paredão é ela, sem dó.', 'Aqui dentro ninguém é amigo.', 'Confessionário, agora!'],
  teen: ['Ninguém vai saber, confia.', 'A festa é amanhã e eu não tenho roupa!', 'Ele me mandou mensagem!!!', 'Prova surpresa? Tô morta.'],
  dorama: ['Eu esperei por você todos esses anos.', 'Não podemos... nossas famílias nunca vão aceitar.', 'Fique com o meu guarda-chuva.', 'Você é diferente de todo mundo.'],
  drama: ['Eu não sou mais aquela pessoa.', 'Por que você não me contou?', 'Às vezes perder é o único jeito.', 'O médico disse que ainda há esperança.'],
  padrao: ['Precisamos conversar.', 'Eu não esperava por isso.', 'Isso muda tudo.', 'Você tem certeza?', 'Então é verdade...'],
};
const ACOES = ['A câmera fecha no rosto dela.', 'Silêncio. Só se ouve a chuva.', 'Ele hesita, olha para trás.', 'A música cresce.', 'Corte seco.', 'Plano aberto da cidade à noite.', 'Ela sorri, mas os olhos dizem outra coisa.'];

const cache = new Map<string, Linha[]>();

/** Roteiro do episódio (ou do programa) que está no ar. */
export function roteiroDe(e: Estado, p: Programa, episodio = 1): Linha[] {
  const chave = `${p.id}:${episodio}`;
  const g = cache.get(chave);
  if (g) return g;
  let linhas: Linha[] = [];
  const prod = p.producaoId ? [...(e.producoes || []), ...(e.estudio || [])].find((x) => x.id === p.producaoId) : undefined;
  if (prod?.roteiro.trim()) linhas = lerRoteiro(prod.roteiro);
  if (linhas.length < 4) linhas = Array.from({ length: 40 }, (_, k) => linhaNoTempo(e, p, episodio, k * 5, 200)).filter((x): x is Linha => !!x);
  cache.set(chave, linhas);
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return linhas;
}

const PROVAS = ['resistência no sol', 'quiz relâmpago', 'equilíbrio na piscina', 'caça ao tesouro', 'prova de comida', 'corrida de obstáculos', 'memória'];
const PARTICIPANTES = ['Kaká', 'Jéssica', 'Marcão', 'Lia', 'Dudu', 'Paty', 'Rodrigo', 'Bia', 'Tiago', 'Nanda'];

/** Destaques da edição do dia (programas ao vivo): provas, atrações e convidados. */
export function destaquesDaEdicao(p: Programa, edicao: string): string[] {
  const r = aleatorio(semente(`${p.id}:ed:${edicao}`));
  const esc = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  switch (p.genero) {
    case 'reality': {
      const a = esc(PARTICIPANTES); let b = esc(PARTICIPANTES); if (b === a) b = PARTICIPANTES[(PARTICIPANTES.indexOf(a) + 3) % PARTICIPANTES.length];
      return [`Prova do líder: ${esc(PROVAS)}`, `Paredão: ${a} × ${b}`, esc(['Festa temática', 'Castigo do monstro', 'Anjo da semana', 'Big fone'])];
    }
    case 'esporte': return [`${esc(['Atlético Estrela', 'União Serrana', 'Real Capital'])} × ${esc(['Litoral EC', 'Grêmio do Porto', 'Estrela do Norte'])} ao vivo`, 'Melhores momentos da rodada', 'Mesa redonda'];
    case 'luta': return [`Luta principal: ${esc(PARTICIPANTES)} × ${esc(PARTICIPANTES)}`, 'Card preliminar', 'Pesagem'];
    case 'game': return [`Rodada do milhão`, `Participante: ${esc(PARTICIPANTES)} de ${esc(['Recife', 'Curitiba', 'Manaus', 'Salvador'])}`, 'Roleta da sorte'];
    case 'auditorio': case 'variedades': case 'humor': return [esc(['Show de calouros', 'Reencontro emocionante', 'Pegadinhas']), esc(['Atração musical', 'Roda de prêmios', 'Concurso de dança']), `Convidado: ${esc(PARTICIPANTES)} ${esc(['Montenegro', 'Calixto', 'Prado'])}`];
    case 'telejornal': case 'policialesco': return ['Manchetes do dia', 'Previsão do tempo', 'Entrevista ao vivo'];
    default: return [esc(['Abertura especial', 'Quadro novo', 'Participação da plateia']), esc(['Convidado surpresa', 'Ao vivo de outra cidade', 'Votação do público'])];
  }
}

function gerarRoteiro(e: Estado, p: Programa, episodio: number): Linha[] {
  const r = aleatorio(semente(`${p.id}:${p.titulo}:${episodio}`));
  const esc = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const g = GENEROS[p.genero];
  const el = elencoDe(e, p);
  if (p.genero === 'reality') {
    const ano = new Date(e.dia * 86_400_000).getUTCFullYear();
    const d = destaquesDaEdicao(p, `${ano}-${episodio}`);
    return [
      { tipo: 'cena', texto: `AO VIVO · ${p.titulo.toUpperCase()} · EDIÇÃO ${ano}-${episodio}` },
      { tipo: 'fala', quem: 'APRESENTADOR', texto: `Boa noite! Hoje tem ${d[0].toLowerCase()}!` },
      { tipo: 'acao', texto: 'Câmeras mostram a casa. Os participantes se reúnem na sala.' },
      { tipo: 'fala', quem: PARTICIPANTES[episodio % PARTICIPANTES.length].toUpperCase(), texto: esc(FALAS.reality) },
      { tipo: 'cena', texto: d[1].toUpperCase() },
      { tipo: 'fala', quem: 'APRESENTADOR', texto: 'O público decide! Vote no site.' },
      { tipo: 'fala', quem: PARTICIPANTES[(episodio + 3) % PARTICIPANTES.length].toUpperCase(), texto: esc(FALAS.reality) },
      { tipo: 'acao', texto: d[2] },
    ];
  }
  if (g.formato === 'casa') {
    const ap = el.apresentador?.nome.split(' ')[0].toUpperCase() || 'APRESENTADOR';
    return [
      { tipo: 'cena', texto: `ESTÚDIO · ${p.titulo.toUpperCase()} · AO VIVO` },
      { tipo: 'fala', quem: ap, texto: `Boa ${['tarde', 'noite'][Math.floor(r() * 2)]}, Brasil! Começa agora o ${p.titulo}!` },
      { tipo: 'acao', texto: 'Plateia aplaude. Vinheta.' },
      { tipo: 'fala', quem: ap, texto: esc(['Hoje o programa está imperdível.', 'Prepare o coração que hoje tem surpresa.', 'E a gente vai começar com tudo!']) },
      { tipo: 'fala', quem: 'PLATEIA', texto: esc(['Uhuuu!', 'Ê, ê, ê!', '(aplausos)']) },
      { tipo: 'fala', quem: ap, texto: esc(['Não sai daí que a gente volta já!', 'Agora, o quadro que vocês mais pedem!', 'Vamos chamar o nosso convidado!']) },
    ];
  }
  const nomes = [el.atriz?.nome, el.ator?.nome].filter(Boolean).map((n) => n!.split(' ')[0].toUpperCase());
  while (nomes.length < 2) nomes.push(esc(['LUÍSA', 'MARCOS', 'BETO', 'CLARA']));
  const locais = LOCAIS[p.genero] || ['SALA', 'RUA', 'ESCRITÓRIO', 'CASA'];
  const parecido: Partial<Record<GeneroId, string>> = { sitcom: 'comedia', minisserie: 'drama', classico: 'comedia', infantil_live: 'infantil', pre_escolar: 'infantil', anime: 'acao', animacao: 'infantil', suspense: 'policial', documentario: 'padrao' };
  const falas = FALAS[p.genero] || FALAS[parecido[p.genero] || 'padrao'] || FALAS.padrao;
  const linhas: Linha[] = [];
  const cenas = 5 + Math.floor(r() * 4);
  for (let i = 0; i < cenas; i++) {
    linhas.push({ tipo: 'cena', texto: `${r() < 0.5 ? 'INT.' : 'EXT.'} ${esc(locais)} — ${esc(['DIA', 'NOITE', 'AMANHECER'])}` });
    linhas.push({ tipo: 'acao', texto: esc(ACOES) });
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++) linhas.push({ tipo: 'fala', quem: nomes[k % nomes.length], texto: esc(falas) });
  }
  return linhas;
}

// ---------- roteiro contínuo (uma linha nova a cada 5 segundos, sem ficar repetindo) ----------
const ABERTURAS = ['', '', 'Olha,', 'Escuta,', 'Sério?', 'Não acredito…', 'Espera,', 'Calma,', 'Sabe o que é?', 'Eu juro,', 'Pelo amor de Deus,', 'Escuta bem:', 'Presta atenção:', 'Agora entendi:'];
const FECHOS = ['!', '.', '…', '?', ', e você sabe disso.', ', não adianta negar.', ' e eu vou provar.', ', ouviu bem?', '. Ponto final.', ' — e isso não acaba aqui.'];
const NUCLEOS: Record<string, string[]> = {
  novela: ['essa mulher quer destruir a nossa família', 'o testamento foi falsificado', 'eu vi vocês dois na fazenda', 'esse filho não é seu', 'a empresa vai à falência amanhã', 'eu nunca deixei de te amar', 'a sua mãe sabia de tudo', 'o casamento está cancelado', 'alguém trocou os bebês na maternidade', 'você vai pagar por cada lágrima', 'a herança vai para o motorista', 'eu voltei para buscar o que é meu'],
  policial: ['a perícia achou uma digital no copo', 'o álibi dele não fecha', 'tem alguém de dentro passando informação', 'o carro foi visto perto do porto', 'a vítima conhecia o assassino', 'o celular dela tem mensagens apagadas', 'precisamos de um mandado agora', 'o delegado está escondendo alguma coisa', 'a câmera do prédio foi desligada às onze', 'esse caso está ligado ao outro'],
  acao: ['temos três minutos antes da explosão', 'eles estão chegando pela esquerda', 'segura firme que eu vou pular', 'o helicóptero não vai esperar', 'cortaram a energia do prédio', 'a senha do cofre mudou', 'ninguém sai daqui vivo sem mim', 'a ponte vai cair'],
  terror: ['a porta do porão abriu sozinha', 'tem alguém respirando atrás de mim', 'as luzes apagaram de novo', 'eu ouvi a voz da minha avó', 'o boneco estava em outro lugar', 'não olha pro espelho', 'a criança não tem reflexo', 'ele voltou'],
  comedia: ['isso definitivamente não estava no plano', 'quem trouxe o bolo errado', 'eu tenho uma ideia, péssima, mas tenho', 'finge que é normal', 'o cachorro comeu o anel de noivado', 'a sogra chegou mais cedo', 'eu disse ESQUERDA', 'a gente pode explicar'],
  romance: ['eu atravessei o país pra te ver', 'fica só mais essa noite', 'você sempre foi você', 'e se a gente tentasse de novo', 'eu guardei a sua carta todos esses anos', 'meu voo sai em uma hora'],
  ficcao: ['os sensores detectaram vida', 'isso viola as leis da física', 'motores em potência máxima', 'não somos os primeiros aqui', 'o sinal vem do futuro', 'a nave está perdendo oxigênio'],
  drama: ['eu não sou mais aquela pessoa', 'por que você não me contou', 'às vezes perder é o único jeito', 'o médico disse que ainda há esperança', 'eu preciso que você me perdoe', 'a gente nunca falou sobre aquele dia'],
  teen: ['ninguém vai saber, confia', 'a festa é amanhã e eu não tenho roupa', 'ele me mandou mensagem', 'prova surpresa? tô morta', 'o grupo inteiro viu o vídeo', 'a gente vai ganhar esse campeonato'],
  dorama: ['eu esperei por você todos esses anos', 'nossas famílias nunca vão aceitar', 'fique com o meu guarda-chuva', 'você é diferente de todo mundo', 'o contrato de casamento termina amanhã'],
  infantil: ['vamos lá, turma', 'que aventura incrível', 'juntos a gente consegue', 'olha, um arco-íris', 'o dragão só quer um amigo', 'cadê o mapa do tesouro'],
  reality: ['eu vim pra ganhar esse prêmio', 'ele tá jogando sujo, todo mundo viu', 'paredão é ela, sem dó', 'aqui dentro ninguém é amigo', 'vou falar no confessionário', 'essa prova foi armada'],
  casa: ['que noite especial a gente tem hoje', 'palmas pra quem está em casa', 'olha só quem chegou', 'vai valer um prêmio de mil reais', 'o próximo quadro é imperdível', 'a plateia está animada', 'manda um beijo pra família', 'não sai daí que tem mais'],
  padrao: ['precisamos conversar', 'eu não esperava por isso', 'isso muda tudo', 'você tem certeza', 'então é verdade', 'ninguém pode saber'],
};
/** Junta abertura + frase + fecho com maiúsculas certas. */
function frase(abertura: string, nucleo: string, fecho: string) {
  const n = /[?…:!]$/.test(abertura) || !abertura ? nucleo.charAt(0).toUpperCase() + nucleo.slice(1) : nucleo;
  return `${abertura} ${n}${fecho}`.trim();
}
const PARECIDO: Partial<Record<GeneroId, string>> = { sitcom: 'comedia', minisserie: 'drama', classico: 'comedia', infantil_live: 'infantil', pre_escolar: 'infantil', anime: 'acao', animacao: 'infantil', suspense: 'policial', documentario: 'padrao' };

/** Linha do roteiro no segundo `seg` do conteúdo (de `total` segundos). Roteiro escrito avança uma vez do começo ao fim;
 * o gerado cria uma linha nova a cada 5 segundos (com cenas novas a cada ~45 s). */
export function linhaNoTempo(e: Estado, p: Programa, episodio: number, seg: number, total: number): Linha | null {
  const prod = p.producaoId ? [...(e.producoes || []), ...(e.estudio || [])].find((x) => x.id === p.producaoId) : undefined;
  const texto = prod ? prod.roteiros?.[episodio] || prod.roteiro : '';
  if (prod && texto.trim()) {
    const chave = `esc:${prod.id}:${episodio}:${texto.length}`;
    let linhas = cache.get(chave);
    if (!linhas) { linhas = lerRoteiro(texto); cache.set(chave, linhas); }
    if (linhas.length >= 4) return linhas[Math.min(linhas.length - 1, Math.floor((Math.max(0, seg) / Math.max(1, total)) * linhas.length))];
  }
  const k = Math.max(0, Math.floor(seg / 5));
  const r = aleatorio(semente(`${p.id}:${episodio}:${k}`));
  const esc = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const g = GENEROS[p.genero];
  const casa = g.formato === 'casa' || p.genero === 'reality';
  const el = elencoDe(e, p);
  if (casa) {
    const ap = el.apresentador?.nome.split(' ')[0].toUpperCase() || 'APRESENTADOR';
    if (k % 12 === 0) return { tipo: 'cena', texto: `${p.titulo.toUpperCase()} · ${esc(['AO VIVO', 'NO PALCO', 'QUADRO NOVO', 'VOLTAMOS', 'PLATEIA'])}` };
    if (k % 12 === 6) return { tipo: 'acao', texto: esc(['Plateia aplaude de pé.', 'Vinheta e luzes piscando.', 'Câmera passeia pela plateia.', 'Música sobe.', 'Close no convidado emocionado.']) };
    const quem = k % 3 === 2 ? esc(['PLATEIA', 'CONVIDADO', 'PARTICIPANTE', 'JURADO']) : ap;
    const base = NUCLEOS[p.genero === 'reality' ? 'reality' : 'casa'];
    return { tipo: 'fala', quem, texto: frase(esc(ABERTURAS), esc(base), esc(FECHOS)) };
  }
  const cena = Math.floor(k / 9);
  if (k % 9 === 0) {
    const rc = aleatorio(semente(`${p.id}:${episodio}:cena${cena}`));
    const locais = LOCAIS[p.genero] || LOCAIS[(PARECIDO[p.genero] || 'drama') as GeneroId] || ['SALA', 'RUA', 'ESCRITÓRIO', 'CASA'];
    return { tipo: 'cena', texto: `${rc() < 0.5 ? 'INT.' : 'EXT.'} ${locais[Math.floor(rc() * locais.length)]} — ${['DIA', 'NOITE', 'AMANHECER', 'FIM DE TARDE'][Math.floor(rc() * 4)]}` };
  }
  if (k % 9 === 1 || k % 9 === 5) return { tipo: 'acao', texto: esc(ACOES) };
  const nomes = [el.atriz?.nome, el.ator?.nome].filter(Boolean).map((n) => n!.split(' ')[0].toUpperCase());
  while (nomes.length < 2) nomes.push(['LUÍSA', 'MARCOS', 'BETO', 'CLARA'][nomes.length + (cena % 2)]);
  const extra = ['DELEGADA', 'MÉDICO', 'VIZINHA', 'MÃE', 'CHEFE', 'AMIGO'][cena % 6];
  const quem = k % 7 === 6 ? extra : nomes[k % 2];
  const pool = NUCLEOS[p.genero] || NUCLEOS[PARECIDO[p.genero] || 'padrao'] || NUCLEOS.padrao;
  return { tipo: 'fala', quem, texto: frase(esc(ABERTURAS), esc(pool), esc(FECHOS)) };
}

// ---------- matérias do telejornal ----------
const ENTREVISTADOS = ['morador', 'comerciante', 'especialista', 'motorista', 'estudante', 'aposentada', 'delegado', 'médica'];

/** Roteiro de uma matéria: cabeça do apresentador, off do repórter, sonora e nota pé. */
export function roteiroDaMateria(m: Pick<Materia, 'id' | 'manchete' | 'editoria'>, apresentador = 'APRESENTADOR'): Linha[] {
  const chave = `m:${m.id}:${apresentador}`;
  const g = cache.get(chave);
  if (g) return g;
  const r = aleatorio(semente(m.id));
  const reporter = talento('apresentador', Math.floor(r() * 200));
  const ent = ENTREVISTADOS[Math.floor(r() * ENTREVISTADOS.length)];
  const titulo = m.manchete.replace(/^(URGENTE: |⭐ EXCLUSIVO: |🎥 )/, '');
  const linhas: Linha[] = [
    { tipo: 'cena', texto: `📸 ${m.editoria.toUpperCase()} · reportagem de ${reporter.nome}` },
    { tipo: 'fala', quem: apresentador, texto: `${titulo}. O repórter ${reporter.nome.split(' ')[0]} tem os detalhes.` },
    { tipo: 'fala', quem: `REPÓRTER (${reporter.nome.split(' ')[0].toUpperCase()})`, texto: ['Desde cedo o movimento aqui é intenso.', 'A situação pegou muita gente de surpresa.', 'Quem passa por aqui não fala de outra coisa.', 'As autoridades ainda avaliam o que aconteceu.'][Math.floor(r() * 4)] },
    { tipo: 'fala', quem: ent.toUpperCase(), texto: ['A gente nunca viu nada assim.', 'Eu espero que resolvam logo.', 'Foi tudo muito rápido.', 'Isso faz diferença pra todo mundo.'][Math.floor(r() * 4)] },
    { tipo: 'fala', quem: apresentador, texto: ['Vamos acompanhar o caso e voltar com novidades.', 'Mais informações a qualquer momento.', 'Uma notícia que mexe com a cidade.'][Math.floor(r() * 3)] },
  ];
  cache.set(chave, linhas);
  return linhas;
}

/** Cores e emojis da "foto" de cada editoria (o jogo monta uma ilustração; a sua redação pode enviar foto). */
export const FOTO_EDITORIA: Record<string, { cor: string; extras: string }> = {
  'Política': { cor: '#3b4a7a', extras: '🏛️🎙️📜' }, 'Economia': { cor: '#1f6d4f', extras: '💹💵🛒' }, 'Polícia': { cor: '#7a1f2b', extras: '🚓🚨🔦' },
  'Esporte': { cor: '#1f7a3f', extras: '⚽🏟️🏆' }, 'Cultura': { cor: '#6a2f7a', extras: '🎭🎨🎶' }, 'Celebridades': { cor: '#8a3a6a', extras: '⭐📸💃' },
  'Clima': { cor: '#2b5a8a', extras: '🌧️⛈️🌡️' }, 'Internacional': { cor: '#2b4a6a', extras: '🌍✈️🗺️' }, 'Cidade': { cor: '#4a4a5a', extras: '🏙️🚌🚧' },
  'Saúde': { cor: '#1f6a7a', extras: '🩺💉🏥' }, 'Tecnologia': { cor: '#3a2f8a', extras: '📱💻🤖' }, 'Bichos': { cor: '#5a6a1f', extras: '🐾🐶🦜' },
  'Educação': { cor: '#7a5a1f', extras: '🎓📚✏️' }, 'Trânsito': { cor: '#8a5a1f', extras: '🚦🚗🛣️' }, 'Agro': { cor: '#4a6a1f', extras: '🌾🚜🐄' },
  'Loterias': { cor: '#1f7a5a', extras: '🍀🎰💰' }, 'Ciência': { cor: '#2f3a8a', extras: '🔬🧪🪐' }, 'Games': { cor: '#6a1f8a', extras: '🎮🕹️🏆' },
  'Gastronomia': { cor: '#8a3a1f', extras: '🍽️🍲👨‍🍳' }, 'Turismo': { cor: '#1f6a8a', extras: '✈️🏖️🧳' },
};
