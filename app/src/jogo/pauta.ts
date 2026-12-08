// Pauta: o que vai ao ar dentro de um programa da casa.
// - Telejornal: a emissora escolhe as notícias do dia (todo dia tem notícias novas, iguais para todos da região).
// - Programas da casa (auditório, talk show, variedades…): quadros e um convidado do banco de talentos.
// - Programa infantil de bloco (estilo "Bom Dia & Cia"): desenhos do acervo exibidos dentro do programa.
import { GENEROS, REGIOES, mixPublico, limitar } from './dados';
import { porId } from './talentos';
import type { Canal, Estado, GeneroId, ItemAcervo, Programa, Publico, Slot } from './tipos';

type SlotPrograma = Extract<Slot, { tipo: 'programa' }>;

// ---------- sorteio fixo ----------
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

// ---------- notícias do dia ----------
export interface Materia {
  id: string;
  editoria: string;
  emoji: string;
  manchete: string;
  interesse: Publico; // quanto cada público se interessa
  peso: number; // importância 1–5
  urgente?: boolean;
  foto?: string;
}

const EDITORIAS: { nome: string; emoji: string; interesse: Publico; modelos: string[] }[] = [
  { nome: 'Política', emoji: '🏛️', interesse: [0, 0.4, 1.1, 1.1], modelos: ['Câmara aprova {lei} em votação apertada', 'Prefeito de {cidade} anuncia {obra}', 'Senado discute {lei} e oposição promete obstrução', 'Governador visita {bairro} e promete {obra}'] },
  { nome: 'Economia', emoji: '💹', interesse: [0, 0.4, 1.2, 0.9], modelos: ['Preço do {produto} sobe {n}% no mês', 'Dólar fecha em queda e bolsa bate recorde', 'Feirão de empregos oferece {n} mil vagas em {cidade}', 'Gasolina fica mais barata a partir de amanhã'] },
  { nome: 'Polícia', emoji: '🚨', interesse: [0, 0.8, 1, 1], modelos: ['Polícia prende quadrilha que roubava {carga} em {bairro}', 'Perseguição termina com batida na {rua}', 'Assalto a joalheria em {bairro} é filmado por câmeras', 'Delegado de {cidade} é afastado após denúncia', 'Operação apreende carga de {carga} no porto', 'Golpe do falso {profissao} faz vítimas em {cidade}'] },
  { nome: 'Esporte', emoji: '⚽', interesse: [0.4, 1.3, 1, 0.7], modelos: ['{time} vence clássico e assume a liderança', 'Craque do {time} se machuca e desfalca o time', '{time} anuncia contratação de atacante estrangeiro', 'Seleção convoca {n} jogadores para amistoso', 'Brasileira é campeã mundial de surfe', 'Torcida do {time} faz festa no aeroporto'] },
  { nome: 'Cultura', emoji: '🎭', interesse: [0.3, 0.9, 0.8, 0.9], modelos: ['Festival de {estilo} lota o centro de {cidade}', 'Museu de {cidade} abre exposição gratuita', 'Show de {estilo} reúne {n} mil pessoas', 'Cinema nacional bate recorde de público'] },
  { nome: 'Celebridades', emoji: '⭐', interesse: [0.3, 1.4, 0.7, 0.8], modelos: ['{famoso} anuncia casamento surpresa', '{famoso} é visto(a) em {bairro} com novo affair', '{famoso} lança livro de memórias', 'Briga nos bastidores: {famoso} deixa novela'] },
  { nome: 'Clima', emoji: '🌦️', interesse: [0.2, 0.5, 1, 1.3], modelos: ['Frente fria derruba temperaturas em {cidade}', 'Alerta de temporal para o fim de semana', 'Calorão: termômetros passam de {n}°C', 'Chuva forte alaga ruas de {bairro}'] },
  { nome: 'Internacional', emoji: '🌍', interesse: [0, 0.6, 1.1, 1], modelos: ['Cúpula mundial discute crise do clima', 'Eleição em país vizinho tem virada no segundo turno', 'Terremoto atinge país asiático; brasileiros estão bem', 'Acordo comercial deve baratear {produto}'] },
  { nome: 'Cidade', emoji: '🏙️', interesse: [0.2, 0.6, 1.1, 1.2], modelos: ['Nova linha de ônibus liga {bairro} ao centro', 'Buraco na {rua} causa congestionamento', 'Mutirão de vacinação em {bairro} neste sábado', 'Obra do metrô em {cidade} atrasa mais seis meses'] },
  { nome: 'Saúde', emoji: '🩺', interesse: [0.1, 0.5, 1, 1.4], modelos: ['Estudo aponta benefício de {habito} para o coração', 'Campanha de vacinação contra gripe começa hoje', 'Hospital de {cidade} ganha nova ala infantil', 'Médicos alertam para aumento de casos de dengue'] },
  { nome: 'Tecnologia', emoji: '📱', interesse: [0.5, 1.4, 0.8, 0.4], modelos: ['Novo celular brasileiro chega às lojas', 'Aplicativo de {produto} cai e deixa usuários sem acesso', 'Robô entrega comida em {bairro}', 'Startup de {cidade} recebe investimento milionário'] },
  { nome: 'Educação', emoji: '🎓', interesse: [0.6, 1, 1, 0.9], modelos: ['Resultado do vestibular sai nesta semana', 'Escolas de {cidade} ganham {n} novas salas', 'Volta às aulas: material escolar sobe {n}%', 'Aluna de {bairro} ganha olimpíada de matemática'] },
  { nome: 'Trânsito', emoji: '🚦', interesse: [0, 0.6, 1.2, 0.9], modelos: ['Engarrafamento recorde de {n} km em {cidade}', 'Acidente interdita a {rua}', 'Radar novo na {rua} começa a multar amanhã', 'Feriadão: estradas devem ter movimento intenso'] },
  { nome: 'Agro', emoji: '🌾', interesse: [0.1, 0.3, 1, 1.2], modelos: ['Safra de {produto} deve ser recorde', 'Geada preocupa produtores do interior', 'Feira agropecuária reúne {n} mil visitantes', 'Preço do {produto} cai com colheita farta'] },
  { nome: 'Loterias', emoji: '🍀', interesse: [0, 0.7, 1.2, 1.3], modelos: ['Prêmio acumulado chega a R$ {n} milhões', 'Apostador de {bairro} ganha sozinho na loteria', 'Mega da Virada: filas nas lotéricas de {cidade}'] },
  { nome: 'Ciência', emoji: '🔬', interesse: [0.6, 1, 0.9, 0.8], modelos: ['Cientistas de {cidade} criam vacina mais barata', 'Eclipse poderá ser visto nesta noite', 'Fóssil de dinossauro é achado no interior', 'Satélite brasileiro entra em órbita'] },
  { nome: 'Games', emoji: '🎮', interesse: [0.9, 1.5, 0.5, 0.1], modelos: ['Campeonato de games lota ginásio em {cidade}', 'Jogo brasileiro é eleito o melhor do ano', 'Console novo esgota em minutos', 'Time de {cidade} vence mundial de e-sports'] },
  { nome: 'Gastronomia', emoji: '🍽️', interesse: [0.3, 0.8, 1, 1.1], modelos: ['Festival gastronômico em {bairro} tem pratos a R$ {n}', 'Chef de {cidade} ganha estrela internacional', 'Feijoada mais famosa da cidade completa {n} anos'] },
  { nome: 'Turismo', emoji: '✈️', interesse: [0.3, 0.8, 1, 1.1], modelos: ['Passagens para o verão ficam {n}% mais baratas', 'Praias de {cidade} ganham selo de qualidade', 'Cruzeiros voltam ao porto com {n} mil turistas'] },
  { nome: 'Bichos', emoji: '🐾', interesse: [1.2, 0.8, 0.7, 1], modelos: ['Filhote de onça nasce no zoológico de {cidade}', 'Cachorro herói salva família em {bairro}', 'Baleias são vistas perto da praia', 'Feira de adoção de pets neste domingo'] },
];
const R = {
  lei: ['reforma tributária', 'novo código de trânsito', 'piso salarial', 'lei do silêncio', 'auxílio para pescadores'],
  obra: ['um novo hospital', 'a reforma da orla', 'creches em todos os bairros', 'um parque linear', 'asfalto novo'],
  bairro: ['Centro', 'Vila Nova', 'Jardim América', 'Boa Vista', 'Santa Luzia', 'Bela Vista', 'Porto', 'Alto da Serra'],
  produto: ['tomate', 'café', 'celulares', 'carne', 'aluguel', 'feijão', 'eletrônicos'],
  carga: ['celulares', 'cigarros', 'eletrônicos', 'fios de cobre', 'carros', 'remédios'],
  rua: ['Avenida Central', 'Rua das Flores', 'Marginal', 'Avenida Beira-Mar', 'Rua Direita'],
  profissao: ['entregador', 'técnico de internet', 'funcionário do banco', 'corretor'],
  time: ['Atlético Estrela', 'Esporte Clube Litoral', 'União Serrana', 'Real Capital', 'Grêmio do Porto'],
  estilo: ['jazz', 'samba', 'rock', 'forró', 'música clássica', 'funk'],
  famoso: ['Bia Montenegro', 'Rafa Calixto', 'Duda Vasconcelos', 'Léo Aragão', 'Nina Prado', 'Caio Brandão'],
  habito: ['caminhar 30 minutos', 'dormir 8 horas', 'comer feijão', 'tomar café'],
};

const cacheNoticias = new Map<string, Materia[]>();
/** As matérias de um dia numa região. Iguais para todos os jogadores da região. */
export function noticiasDoDia(dia: number, regiao: string): Materia[] {
  const chave = `${dia}:${regiao}`;
  const guardada = cacheNoticias.get(chave);
  if (guardada) return guardada;
  const r = aleatorio(semente(chave));
  const cidade = REGIOES.find((x) => x.id === regiao)?.nome || 'Rio de Janeiro';
  const escolher = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const preencher = (m: string) => m.replace(/\{(\w+)\}/g, (_, k: string) => (k === 'cidade' ? cidade : k === 'n' ? String(5 + Math.floor(r() * 40)) : escolher((R as Record<string, string[]>)[k] || ['?'])));
  const lista: Materia[] = [];
  const usados = new Set<string>();
  for (let k = 0; lista.length < 16 && k < 80; k++) {
    const ed = EDITORIAS[Math.floor(r() * EDITORIAS.length)];
    const manchete = preencher(escolher(ed.modelos));
    if (usados.has(manchete)) continue;
    usados.add(manchete);
    const variar = (v: number) => Math.round(v * (0.75 + r() * 0.5) * 100) / 100;
    lista.push({ id: `n${dia}-${lista.length}`, editoria: ed.nome, emoji: ed.emoji, manchete, interesse: ed.interesse.map(variar) as Publico, peso: 1 + Math.floor(r() * 5) });
  }
  // a notícia mais importante do dia vira urgente
  const top = [...lista].sort((a, b) => b.peso - a.peso)[0];
  if (top) { top.urgente = true; top.peso = 5; top.manchete = `URGENTE: ${top.manchete}`; }
  cacheNoticias.set(chave, lista);
  if (cacheNoticias.size > 60) cacheNoticias.delete(cacheNoticias.keys().next().value!);
  return lista;
}
/** Notícias do dia + matérias da sua equipe de reportagem (exclusivas primeiro). */
export function noticiasParaPauta(e: Estado, c: Canal, diaAbs: number): Materia[] {
  const proprias: Materia[] = c.jogador ? (e.redacao?.materias || []).filter((m) => m.dia === diaAbs || m.dia === diaAbs - 1).map((m) => ({
    id: m.id, editoria: m.editoria, emoji: m.emoji, manchete: `${m.exclusiva ? '⭐ EXCLUSIVO: ' : '🎥 '}${m.titulo}`, interesse: m.interesse, peso: m.exclusiva ? 5 : 4, foto: m.foto,
  })) : [];
  return [...proprias, ...noticiasDoDia(diaAbs, e.regiao)];
}

export const materiaPorId = (id: string, regiao: string) => {
  const dia = Number(id.slice(1).split('-')[0]);
  return Number.isFinite(dia) ? noticiasDoDia(dia, regiao).find((m) => m.id === id) || null : null;
};

// ---------- quadros dos programas da casa ----------
export interface Quadro { id: string; nome: string; emoji: string; interesse: Publico }
const Q = (id: string, nome: string, emoji: string, interesse: Publico): Quadro => ({ id, nome, emoji, interesse });
export const QUADROS: Partial<Record<GeneroId, Quadro[]>> = {
  auditorio: [Q('calouros', 'Show de calouros', '🎤', [0.6, 1, 0.9, 1.1]), Q('pegadinha', 'Pegadinhas', '😜', [0.8, 1.2, 0.9, 0.8]), Q('premios', 'Roda de prêmios', '🎁', [0.6, 0.8, 1.1, 1.2]), Q('musica', 'Atração musical', '🎶', [0.4, 1.1, 0.9, 1]), Q('namoro', 'Namoro na TV', '💘', [0.1, 1.3, 1, 0.7]), Q('reencontro', 'Reencontro emocionante', '🥹', [0.2, 0.6, 1.1, 1.4]), Q('danca', 'Concurso de dança', '💃', [0.6, 1.2, 0.9, 0.9]), Q('casa', 'Reforma da casa', '🏠', [0.2, 0.6, 1.2, 1.3])],
  talkshow: [Q('entrevista', 'Entrevista principal', '🛋️', [0.1, 0.9, 1.1, 1]), Q('banda', 'Banda da casa', '🎷', [0.2, 1, 0.9, 0.8]), Q('monologo', 'Monólogo de humor', '🎙️', [0.1, 1.2, 1, 0.7]), Q('jogo', 'Jogo com a plateia', '🎯', [0.3, 1.1, 0.9, 0.7]), Q('noticia', 'Comentário da semana', '🗞️', [0, 0.6, 1.2, 1.1]), Q('viral', 'Vídeos virais', '📱', [0.4, 1.4, 0.8, 0.5]), Q('culinaria', 'Cozinhando com o convidado', '🍳', [0.2, 0.8, 1, 1.1])],
  humor: [Q('esquete', 'Esquetes', '🤡', [0.5, 1.2, 1, 0.8]), Q('stand', 'Stand-up', '🎤', [0.1, 1.2, 1.1, 0.6]), Q('imitacao', 'Imitações', '🎭', [0.4, 1, 1, 1.1]), Q('escolinha', 'Escolinha', '🏫', [0.6, 0.8, 0.9, 1.3])],
  culinaria: [Q('receita', 'Receita do dia', '🍲', [0.1, 0.5, 1.1, 1.3]), Q('desafio', 'Desafio de chefs', '🔥', [0.3, 1.1, 1, 0.8]), Q('vovo', 'Receita da vovó', '👵', [0.2, 0.4, 1, 1.5]), Q('fit', 'Comida saudável', '🥗', [0.1, 1, 1.1, 0.9])],
  esporte: [Q('ao_vivo', 'Jogo ao vivo', '⚽', [0.3, 1.2, 1.2, 0.8]), Q('mesa', 'Mesa redonda', '🗣️', [0, 0.9, 1.2, 1]), Q('gols', 'Gols da rodada', '🥅', [0.4, 1.3, 1.1, 0.8]), Q('bastidores', 'Bastidores', '🎬', [0.2, 1, 0.9, 0.7])],
  game: [Q('perguntas', 'Perguntas e respostas', '❓', [0.4, 0.9, 1.1, 1.2]), Q('roleta', 'Roleta', '🎡', [0.6, 1, 1, 1]), Q('final', 'Rodada final do milhão', '💰', [0.3, 1.1, 1.2, 1.1]), Q('famosos', 'Especial com famosos', '⭐', [0.4, 1.2, 1, 0.9])],
  variedades: [Q('receita', 'Receita rápida', '🍳', [0.1, 0.4, 1.1, 1.3]), Q('saude', 'Dica de saúde', '🩺', [0, 0.4, 1, 1.4]), Q('fofoca', 'Fofoca dos famosos', '💅', [0.1, 1.2, 0.9, 1]), Q('consumidor', 'Defesa do consumidor', '🧾', [0, 0.5, 1.2, 1.2]), Q('moda', 'Moda e beleza', '👗', [0.1, 1.1, 1, 0.8]), Q('horoscopo', 'Horóscopo', '🔮', [0.1, 0.9, 1, 1.2]), Q('pets', 'Cantinho dos pets', '🐶', [0.9, 0.8, 0.9, 1.1]), Q('ao_vivo', 'Repórter ao vivo na rua', '🎥', [0.1, 0.6, 1.1, 1.2])],
  revista: [Q('reportagem', 'Grande reportagem', '🔎', [0.1, 0.8, 1.2, 1.1]), Q('esporte', 'Gols do domingo', '⚽', [0.3, 1.2, 1.1, 0.8]), Q('medico', 'Quadro médico', '🩺', [0, 0.4, 1.1, 1.4]), Q('musical', 'Clipe exclusivo', '🎬', [0.3, 1.3, 0.8, 0.6]), Q('denuncia', 'Denúncia investigativa', '🕵️', [0, 0.8, 1.2, 1.1]), Q('humor', 'Quadro de humor', '😂', [0.4, 1.1, 1, 0.8]), Q('mundo', 'Correspondente internacional', '🌍', [0, 0.7, 1.2, 1])],
  musical: [Q('aovivo', 'Show ao vivo', '🎸', [0.3, 1.4, 0.9, 0.6]), Q('parada', 'Parada de sucessos', '📈', [0.5, 1.4, 0.8, 0.5]), Q('raiz', 'Música de raiz', '🪕', [0.1, 0.4, 1, 1.5]), Q('karaoke', 'Karaokê', '🎤', [0.6, 1.1, 0.9, 0.9])],
  reality: [Q('prova', 'Prova do líder', '🏆', [0.2, 1.3, 1, 0.7]), Q('paredao', 'Paredão', '🧱', [0.1, 1.4, 1.1, 0.8]), Q('festa', 'Festa', '🎉', [0.1, 1.3, 0.8, 0.5]), Q('confessionario', 'Confessionário', '🎥', [0.1, 1.1, 1, 0.8])],
  educativo: [Q('letras', 'Aprendendo as letras', '🔤', [1.5, 0.2, 0.3, 0.5]), Q('numeros', 'Conta comigo', '🔢', [1.4, 0.2, 0.3, 0.4]), Q('natureza', 'Bichos e natureza', '🌳', [1.3, 0.5, 0.5, 0.7]), Q('ingles', 'Inglês divertido', '🇬🇧', [1.2, 0.6, 0.4, 0.3])],
  debate: [Q('politica', 'Debate político', '🏛️', [0, 0.5, 1.3, 1.2]), Q('futebol', 'Mesa de futebol', '⚽', [0.1, 1.1, 1.2, 0.8]), Q('polemica', 'Tema polêmico', '🔥', [0, 1, 1.2, 1]), Q('especialista', 'Convidado especialista', '🎓', [0, 0.6, 1.1, 1.2])],
  rural: [Q('safra', 'Previsão da safra', '🌾', [0, 0.2, 1, 1.4]), Q('receita', 'Receita da roça', '🍲', [0.2, 0.3, 1, 1.5]), Q('maquina', 'Máquinas do campo', '🚜', [0.4, 0.4, 1.1, 1.1]), Q('modao', 'Moda de viola', '🪕', [0.1, 0.3, 0.9, 1.6])],
  religioso: [Q('mensagem', 'Mensagem do dia', '🙏', [0.1, 0.3, 0.9, 1.5]), Q('louvor', 'Louvor', '🎶', [0.2, 0.5, 0.9, 1.4]), Q('testemunho', 'Testemunhos', '🥹', [0.1, 0.4, 1, 1.5])],
  luta: [Q('principal', 'Luta principal', '🥊', [0, 1.4, 1.2, 0.4]), Q('cinturao', 'Disputa de cinturão', '🏆', [0, 1.5, 1.2, 0.5]), Q('pesagem', 'Pesagem e encarada', '⚖️', [0, 1.2, 1, 0.3])],
  bloco_infantil: [Q('brincadeira', 'Brincadeira no estúdio', '🎈', [1.5, 0.3, 0.2, 0.3]), Q('musica', 'Musiquinha', '🎶', [1.4, 0.2, 0.3, 0.4]), Q('ligacao', 'Ligue e ganhe', '☎️', [1.3, 0.4, 0.3, 0.4]), Q('desenhe', 'Desenho do telespectador', '🖍️', [1.3, 0.2, 0.3, 0.5]), Q('fantoches', 'Teatro de fantoches', '🧸', [1.5, 0.1, 0.2, 0.4]), Q('ciencia', 'Experiência de ciência', '🧪', [1.3, 0.6, 0.3, 0.3])],
};

/** Programas ao vivo: não têm episódios, têm a edição do dia (que muda sempre). */
export const AO_VIVO: GeneroId[] = ['reality', 'auditorio', 'talkshow', 'esporte', 'luta', 'telejornal', 'policialesco', 'variedades', 'revista', 'game', 'musical', 'debate', 'religioso', 'rural', 'culinaria', 'humor', 'bloco_infantil', 'educativo'];
export const ehAoVivo = (p?: Programa | null) => !!p && AO_VIVO.includes(p.genero);
/** Código da edição: ano + número (ex.: 2026-14). */
export function codigoEdicao(e: Estado, p: Programa, item?: ItemAcervo | null, noAr = false) {
  const ano = new Date(e.dia * 86_400_000).getUTCFullYear();
  return `${ano}-${Math.max(1, (item?.exibidos || 0) + (noAr ? 0 : 1))}`;
}

/** A emissora configura o conteúdo só do que é dela: jornalismo e produções do próprio estúdio.
 * O resto (comprado ou licenciado) vem pronto: a produtora responsável define quadros, convidados e roteiro. */
export function ehProprio(e: Estado, c: Canal, p: Programa) {
  if (!c.jogador) return true;
  if (p.genero === 'telejornal' || p.genero === 'policialesco') return true;
  return !!p.producaoId && !!e.estudio?.some((x) => x.id === p.producaoId);
}

const DESENHOS_NPC = ['Patrulha Estelar', 'Turma do Pipoca', 'Dino Dudu', 'Pequena Bruxa Lili', 'Robozinho Zé', 'Planeta Bichos', 'As Aventuras de Kiko', 'Fadinhas do Lago'];

/** Conteúdo que a produtora responsável preparou para a edição (programas de terceiros). */
function pautaDaProdutora(e: Estado, p: Programa, t: 'quadros' | 'bloco', diaAbs: number): ResultadoPauta {
  const r = aleatorio(semente(`${p.id}:${diaAbs}`));
  const fator = limitar(0.92 + (p.qualidade / 100) * 0.16, 0.9, 1.1);
  if (t === 'bloco') {
    const n = 3 + Math.floor(r() * 3);
    const itens = Array.from({ length: n }, () => DESENHOS_NPC[Math.floor(r() * DESENHOS_NPC.length)]).map((nome, i) => ({ id: `npc${i}`, emoji: '🧸', texto: nome }));
    return { fator, auto: true, custo: 0, itens };
  }
  const quadros = [...(QUADROS[p.genero] || [])].sort(() => r() - 0.5).slice(0, 3);
  return { fator, auto: true, custo: 0, itens: quadros.map((q) => ({ id: `q:${q.id}`, emoji: q.emoji, texto: q.nome })) };
}

/** Programa que usa pauta de notícias, quadros ou desenhos? */
export function tipoDePauta(p: Programa): 'jornal' | 'quadros' | 'bloco' | null {
  if (p.genero === 'telejornal' || p.genero === 'policialesco') return 'jornal';
  if (p.genero === 'bloco_infantil') return 'bloco';
  if (QUADROS[p.genero]) return 'quadros';
  return null;
}

/** Quantos itens cabem na pauta (pela duração). */
export function capacidade(p: Programa, eps = 1) {
  const dur = p.duracao * eps;
  const t = tipoDePauta(p);
  if (t === 'jornal') return limitar(Math.floor(dur / 6), 3, 12);
  if (t === 'bloco') return limitar(Math.floor(dur / 22), 2, 10);
  return limitar(Math.floor(dur / 15), 2, 8);
}

/** Dia absoluto em que um dia da semana da grade vai ao ar (hoje ou depois). */
export function diaDaGrade(e: Estado, diaSemana: number) {
  let d = e.semanaInicio + diaSemana;
  while (d < e.dia) d += 7;
  return d;
}

/** Desenhos que podem entrar num bloco infantil: séries infantis/anime e filmes de animação do acervo. */
export const ehDesenho = (p?: Programa) => !!p && ['infantil', 'anime', 'animacao', 'pre_escolar', 'infantil_live'].includes(p.genero);

export interface ResultadoPauta { fator: number; itens: { id: string; emoji: string; texto: string; editoria?: string; foto?: string }[]; auto: boolean; custo: number }

const pontuar = (interesse: Publico, mix: Publico) => interesse.reduce((t, v, i) => t + v * mix[i], 0);

/** Como a pauta afeta a audiência do programa naquele dia e hora (fator ~0,6 a 1,3). */
export function avaliarPauta(e: Estado, c: Canal, slot: SlotPrograma, p: Programa, hora: number, diaAbs: number): ResultadoPauta {
  const t = tipoDePauta(p);
  if (!t) return { fator: 1, itens: [], auto: true, custo: 0 };
  if (slot.fator) return { fator: slot.fator, itens: [], auto: true, custo: 0 }; // emissora de outro jogador (já calculado lá)
  if (t !== 'jornal' && !ehProprio(e, c, p)) return pautaDaProdutora(e, p, t, diaAbs);
  const mix = mixPublico(hora);
  const cap = capacidade(p, slot.eps || 1);
  const pauta = slot.pauta;

  if (t === 'jornal') {
    const hoje = noticiasParaPauta(e, c, diaAbs);
    const valor = (m: Materia) => pontuar(m.interesse, mix) * (0.6 + m.peso / 5) * (m.id.startsWith('x') ? 1.3 : 1);
    const melhor = [...hoje].sort((a, b) => valor(b) - valor(a)).slice(0, cap);
    const ideal = melhor.reduce((s, m) => s + valor(m), 0) || 1;
    if (!pauta?.itens.length || pauta.dia !== diaAbs) {
      // pauta automática da redação: razoável, mas sem o toque do editor
      return { fator: 1, auto: true, custo: 0, itens: melhor.slice(0, cap).map((m) => ({ id: m.id, emoji: m.emoji, texto: m.manchete, editoria: m.editoria, foto: m.foto })) };
    }
    const escolhidas = pauta.itens.map((id) => hoje.find((m) => m.id === id)).filter((m): m is Materia => !!m).slice(0, cap);
    const soma = escolhidas.reduce((s, m) => s + valor(m), 0);
    const editorias = new Set(escolhidas.map((m) => m.editoria)).size;
    let fator = 0.8 + 0.42 * Math.min(1, soma / ideal);
    if (escolhidas.some((m) => m.urgente)) fator += 0.04;
    if (editorias >= 4) fator += 0.03;
    if (escolhidas.length < Math.min(3, cap)) fator -= 0.1;
    return { fator: limitar(fator, 0.7, 1.3), auto: false, custo: 0, itens: escolhidas.map((m) => ({ id: m.id, emoji: m.emoji, texto: m.manchete, editoria: m.editoria, foto: m.foto })) };
  }

  if (t === 'bloco') {
    const desenhos = (pauta?.itens || [])
      .map((id) => ({ id, p: e.programas[id], item: c.acervo.find((x) => x.programaId === id) }))
      .filter((x): x is { id: string; p: Programa; item: ItemAcervo } => ehDesenho(x.p) && !!x.item && x.item.restantes !== 0)
      .slice(0, cap);
    if (!desenhos.length) {
      // sem desenhos: só o apresentador enrolando
      return { fator: 0.6, auto: true, custo: 0, itens: [{ id: 'vazio', emoji: '🎈', texto: 'Brincadeiras no estúdio (sem desenhos)' }] };
    }
    const qDes = desenhos.reduce((s, x) => s + x.p.qualidade * (0.5 + 0.5 * x.item.frescor), 0) / desenhos.length;
    const qEf = 0.35 * p.qualidade + 0.65 * qDes;
    const base = (q: number) => 0.15 + Math.pow(q / 100, 1.3);
    const cheio = Math.min(1, desenhos.length / cap);
    return {
      fator: limitar((base(qEf) / base(p.qualidade)) * (0.8 + 0.2 * cheio), 0.6, 1.6), auto: false, custo: 0,
      itens: desenhos.map((x) => ({ id: x.id, emoji: GENEROS[x.p.genero].emoji, texto: x.p.titulo })),
    };
  }

  // quadros + convidado
  const quadros = QUADROS[p.genero] || [];
  const escolhidos = (pauta?.itens || []).filter((id) => id.startsWith('q:')).map((id) => quadros.find((q) => `q:${q.id}` === id)).filter((q): q is Quadro => !!q).slice(0, cap);
  const convidadoId = pauta?.itens.find((id) => id.startsWith('t:'))?.slice(2);
  const convidado = convidadoId ? porId(convidadoId) : null;
  if (!escolhidos.length && !convidado) return { fator: 1, auto: true, custo: 0, itens: [] };
  const melhorMedia = Math.max(...quadros.map((q) => pontuar(q.interesse, mix)));
  const media = escolhidos.length ? escolhidos.reduce((s, q) => s + pontuar(q.interesse, mix), 0) / escolhidos.length : melhorMedia * 0.8;
  let fator = 0.88 + 0.22 * Math.min(1, media / melhorMedia) + (escolhidos.length >= Math.min(3, cap) ? 0.03 : 0);
  if (convidado) fator += (convidado.fama / 100) * 0.14;
  const itens = escolhidos.map((q) => ({ id: `q:${q.id}`, emoji: q.emoji, texto: q.nome }));
  if (convidado) itens.push({ id: `t:${convidado.id}`, emoji: '⭐', texto: `Convidado(a): ${convidado.nome}` });
  return { fator: limitar(fator, 0.8, 1.3), auto: false, custo: convidado ? convidado.cache : 0, itens };
}

/** Define a pauta de um horário. Notícias valem só para o dia escolhido. */
export function definirPauta(e: Estado, c: Canal, dia: number, hora: number, itens: string[] | null): string | null {
  const slot = c.grade[dia][hora];
  if (!slot || slot.tipo !== 'programa') return 'Programa não encontrado.';
  const p = e.programas[slot.p];
  if (!p || !tipoDePauta(p)) return 'Esse programa não tem pauta.';
  if (!itens) { delete slot.pauta; return null; }
  const cap = capacidade(p, slot.eps || 1);
  const convidados = itens.filter((i) => i.startsWith('t:'));
  if (convidados.length > 1) return 'Só um convidado por programa.';
  const semConvidado = itens.filter((i) => !i.startsWith('t:'));
  if (semConvidado.length > cap) return `Cabem no máximo ${cap} itens nesse programa.`;
  slot.pauta = { dia: tipoDePauta(p) === 'jornal' ? diaDaGrade(e, dia) : undefined, itens: [...semConvidado, ...convidados] };
  return null;
}

/** Item da pauta no ar num minuto do conteúdo (para a TV mostrar a manchete, o quadro ou o desenho). */
export function itemNoAr(r: ResultadoPauta, minutoConteudo: number, duracao: number) {
  if (!r.itens.length) return null;
  const lista = r.itens.filter((x) => !x.id.startsWith('t:'));
  const fonte = lista.length ? lista : r.itens;
  const k = Math.min(fonte.length - 1, Math.floor((minutoConteudo / Math.max(1, duracao)) * fonte.length));
  return fonte[Math.max(0, k)];
}
