// Motor de simulação do TVerso (modo emissora contra o computador).
// Todas as funções recebem uma cópia do estado e a alteram diretamente.
import {
  ANUNCIANTES, EVENTOS, FAIXAS, GENEROS, POP, PRECO_MILHAO, RIVAIS, SLOTS, TV_LIGADA,
  entre, faixaDaHora, gerarPrograma, limitar, mixPublico, sortear, dinheiro,
} from './dados';
import type { Canal, Categoria, Celula, Contrato, Estado, FaixaId, GeneroId, ItemAcervo, Noticia, Programa } from './tipos';

export const VERSAO = 1;
const OUTROS = 0.35; // concorrência de "outras coisas" (streaming, TV desligada…)
const FIXO_ABERTA = 450_000;
const FIXO_CABO = 350_000;
const CUSTO_SINAL = 1_200_000;
const LIMITE_FALENCIA = -2_000_000;

// ---------- tempo ----------
export const semanaDe = (e: Estado) => Math.floor(e.dia / 7) + 1;
export const diaSemana = (e: Estado) => e.dia % 7;
export const slotDaHora = (h: number) => SLOTS.indexOf(h);
export const noAr = (h: number) => slotDaHora(h) >= 0;
export const jogadorDe = (e: Estado) => e.canais.find((c) => c.jogador)!;

const novoId = (e: Estado, prefixo: string) => `${prefixo}${++e.seq}`;

export function noticiar(e: Estado, texto: string, tipo: Noticia['tipo'] = 'info') {
  e.noticias.unshift({ id: novoId(e, 'n'), dia: e.dia, hora: e.hora, texto, tipo });
  if (e.noticias.length > 40) e.noticias.length = 40;
}

function lancar(c: Canal, cat: Categoria, valor: number) {
  c.caixa += valor;
  c.fin[cat] = (c.fin[cat] || 0) + valor;
}

// ---------- criação ----------
function gradeVazia(): (Celula | null)[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: SLOTS.length }, () => null));
}

function novoCanal(id: string, nome: string, cor: string, tipo: 'aberta' | 'cabo', jogador: boolean): Canal {
  return {
    id, nome, cor, tipo, jogador,
    caixa: tipo === 'aberta' ? 3_000_000 : 2_500_000,
    prestigio: jogador ? 30 : entre(35, 55),
    cobertura: tipo === 'aberta' ? (jogador ? 0.5 : 0.6) : 0,
    assinantes: tipo === 'cabo' ? 9 : 0,
    acervo: [], grade: gradeVazia(), nivelComercial: 1, contratos: [], emprestimo: 0,
    somaPontos: 0, horasMedidas: 0, fin: {},
  };
}

function adicionarAoAcervo(c: Canal, p: Programa) {
  c.acervo.push({ programaId: p.id, restantes: p.exibicoes, episodio: 1, frescor: 1, exibidos: 0 });
}

function criarPrograma(e: Estado, genero?: GeneroId, opcoes?: { qMin?: number; qMax?: number }) {
  const p = gerarPrograma(novoId(e, 'p'), genero, opcoes);
  e.programas[p.id] = p;
  return p;
}

export function novoJogo(cfg: { nome: string; cor: string; tipo: 'aberta' | 'cabo' }): Estado {
  const e: Estado = {
    versao: VERSAO, dia: 0, hora: 6, velocidade: 1, canais: [], programas: {}, mercado: [], ofertas: [],
    audHoje: SLOTS.map(() => null), audOntem: SLOTS.map(() => null), historico: [], noticias: [],
    evento: null, falido: false, seq: 0,
  };
  const eu = novoCanal('jogador', cfg.nome, cfg.cor, cfg.tipo, true);
  e.canais.push(eu);
  RIVAIS.forEach((r, i) => e.canais.push(novoCanal(`ia${i}`, r.nome, r.cor, r.tipo, false)));

  // pacote inicial do jogador
  const inicial: [GeneroId, number, number][] = [
    ['telejornal', 35, 55], ['infantil', 35, 60], ['infantil', 30, 55], ['novela', 35, 55], ['sitcom', 30, 55], ['policial', 30, 55],
    ['acao', 40, 65], ['comedia', 35, 60], ['drama', 30, 55], ['culinaria', 30, 50], ['auditorio', 30, 50], ['talkshow', 30, 50],
  ];
  inicial.forEach(([g, a, b]) => adicionarAoAcervo(eu, criarPrograma(e, g, { qMin: a, qMax: b })));
  montarGradeAuto(e, eu, false);

  // rivais com acervo e grade montada
  e.canais.filter((c) => !c.jogador).forEach((c) => {
    for (let i = 0; i < 22; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 20, qMax: 85 }));
    (['telejornal', 'infantil', 'novela'] as GeneroId[]).forEach((g) => adicionarAoAcervo(c, criarPrograma(e, g)));
    montarGradeAuto(e, c, false);
  });

  renovarMercado(e, true);
  renovarOfertas(e);
  noticiar(e, `${cfg.nome} entrou no ar com uma grade básica. Melhore a grade e compre programas no Mercado!`, 'bom');
  calcularHora(e);
  return e;
}

// ---------- atratividade e audiência ----------
export function atratividade(e: Estado, c: Canal, p: Programa | null, item: ItemAcervo | null, h: number, publico: number): number {
  if (!p || !item) return 0.08; // programação de preenchimento
  const g = GENEROS[p.genero];
  const q = p.qualidade / 100;
  let a = (0.15 + Math.pow(q, 1.3)) * g.afinidade[publico];
  a *= 0.35 + 0.65 * item.frescor;
  a *= g.horasBoas.includes(h) ? 1.15 : 0.85;
  if (publico === 0 && p.classificacao >= 14) a *= 0.1;
  a *= 0.85 + 0.3 * (c.prestigio / 100);
  a *= [1.05, 1, 0.9][c.nivelComercial];
  if (e.evento?.genero === p.genero) a *= e.evento.bonus || 1;
  if (p.formato === 'serie' && item.exibidos > 0) a *= 1.05; // público fiel
  return a;
}

/** Nota de 0 a 5 de quanto um programa combina com um horário (para ajudar o jogador). */
export function encaixe(e: Estado, c: Canal, p: Programa, item: ItemAcervo, h: number): number {
  const mix = mixPublico(h);
  let s = 0;
  for (let d = 0; d < 4; d++) s += mix[d] * atratividade(e, c, p, item, h, d);
  return limitar(Math.round(s * 5 * 10) / 10, 0, 5);
}

export function celulaEm(e: Estado, c: Canal, dia: number, slot: number) {
  const cel = c.grade[dia][slot];
  if (!cel) return null;
  const p = e.programas[cel.p];
  const item = c.acervo.find((i) => i.programaId === cel.p) || null;
  if (!p || !item) return null;
  return { cel, p, item };
}

/** Problemas de classificação indicativa (só TV aberta). */
export function violaClassificacao(c: Canal, p: Programa, h: number) {
  if (c.tipo !== 'aberta') return false;
  const cedo = h >= 6 && h < 20;
  const antes22 = h >= 6 && h < 22;
  const antes23 = h >= 6 && h < 23;
  return (p.classificacao >= 14 && cedo) || (p.classificacao >= 16 && antes22) || (p.classificacao >= 18 && antes23);
}

/** Calcula a audiência da hora atual, receitas e efeitos da exibição. */
export function calcularHora(e: Estado) {
  const h = e.hora;
  const slot = slotDaHora(h);
  if (slot < 0) return;
  const d = diaSemana(e);
  const tv = TV_LIGADA[h] * (e.evento?.tv || 1);
  const mix = mixPublico(h);

  const emCena = e.canais.map((c) => celulaEm(e, c, d, slot));
  const aud: number[] = e.canais.map(() => 0);

  for (let pub = 0; pub < 4; pub++) {
    const espectadores = POP * tv * mix[pub];
    const atr = e.canais.map((c, i) => Math.pow(atratividade(e, c, emCena[i]?.p || null, emCena[i]?.item || null, h, pub), 2));
    const soma = atr.reduce((a, b) => a + b, 0) + OUTROS * OUTROS;
    e.canais.forEach((c, i) => {
      const alcance = c.tipo === 'aberta' ? c.cobertura : c.assinantes / POP;
      aud[i] += espectadores * (atr[i] / soma) * alcance;
    });
  }

  const registro: Record<string, number> = {};
  e.canais.forEach((c, i) => {
    const pontos = (aud[i] / POP) * 100;
    registro[c.id] = Math.round(pontos * 10) / 10;
    c.somaPontos += pontos;
    c.horasMedidas++;

    // comerciais avulsos
    const precoFaixa = FAIXAS[faixaDaHora(h)].preco;
    const receita = aud[i] * PRECO_MILHAO * precoFaixa * [0.5, 1, 1.5][c.nivelComercial] * (c.tipo === 'cabo' ? 0.6 : 1);
    lancar(c, 'comerciais', Math.round(receita));

    const atual = emCena[i];
    if (atual) exibir(e, c, atual.cel, atual.p, atual.item, h);
    if (c.jogador) cumprirContratos(e, c, pontos, h);
  });
  e.audHoje[slot] = registro;
}

function exibir(e: Estado, c: Canal, cel: Celula, p: Programa, item: ItemAcervo, h: number) {
  if (p.formato === 'casa') {
    lancar(c, 'producao', -p.preco);
    item.frescor = Math.max(0.3, item.frescor - 0.02);
  }
  if (cel.parte !== 0) return; // só conta no início do bloco
  item.exibidos++;
  if (violaClassificacao(c, p, h)) {
    lancar(c, 'multas', -50_000);
    c.prestigio = Math.max(0, c.prestigio - 1);
    if (c.jogador) noticiar(e, `Multa de R$ 50 mil: "${p.titulo}" (${p.classificacao} anos) exibido fora do horário permitido.`, 'ruim');
  }
  if (p.formato === 'filme') item.frescor = Math.max(0, item.frescor - 0.35);
  if (p.formato === 'serie') {
    item.frescor = Math.max(0.2, item.frescor - 0.02);
    item.episodio++;
  }
  if (item.restantes > 0) {
    item.restantes--;
    if (item.restantes === 0) {
      removerDoAcervo(c, p.id);
      if (c.jogador) {
        noticiar(e, p.formato === 'serie' ? `Último episódio de "${p.titulo}" foi ao ar. A série saiu da grade.` : `Licença de "${p.titulo}" acabou. O filme saiu do acervo.`, 'info');
      }
    }
  }
}

function removerDoAcervo(c: Canal, programaId: string) {
  c.acervo = c.acervo.filter((i) => i.programaId !== programaId);
  c.grade.forEach((dia) => dia.forEach((cel, s) => { if (cel?.p === programaId) dia[s] = null; }));
}

function cumprirContratos(e: Estado, c: Canal, pontos: number, h: number) {
  const faixa = faixaDaHora(h);
  const contrato = c.contratos.find((k) => k.faixa === faixa && pontos >= k.minPontos && k.feitos < k.total);
  if (!contrato) return;
  contrato.feitos++;
  lancar(c, 'patrocinio', contrato.valor);
  if (contrato.feitos >= contrato.total) {
    c.contratos = c.contratos.filter((k) => k.id !== contrato.id);
    c.prestigio = Math.min(100, c.prestigio + 1);
    noticiar(e, `Contrato com ${contrato.anunciante} cumprido! Total recebido: ${dinheiro(contrato.valor * contrato.total)}.`, 'bom');
  }
}

// ---------- relógio ----------
export function avancarHora(e: Estado) {
  if (e.falido) return;
  if (e.hora === 1) {
    novoDia(e);
    e.hora = 6;
  } else {
    e.hora = (e.hora + 1) % 24;
  }
  calcularHora(e);
  const eu = jogadorDe(e);
  if (eu.caixa < LIMITE_FALENCIA) {
    e.falido = true;
    e.velocidade = 0;
    noticiar(e, 'Sua emissora faliu. O caixa passou de R$ 2 mi negativos.', 'ruim');
  }
}

function novoDia(e: Estado) {
  e.audOntem = e.audHoje;
  e.audHoje = SLOTS.map(() => null);
  e.dia++;

  e.canais.forEach((c) => c.acervo.forEach((i) => { i.frescor = Math.min(1, i.frescor + 0.06); }));

  // prazos de contratos
  const eu = jogadorDe(e);
  eu.contratos = eu.contratos.filter((k) => {
    if (e.dia <= k.prazoDia) return true;
    lancar(eu, 'multas', -k.multa);
    eu.prestigio = Math.max(0, eu.prestigio - 2);
    noticiar(e, `Contrato com ${k.anunciante} venceu sem ser cumprido (${k.feitos}/${k.total}). Multa de ${dinheiro(k.multa)}.`, 'ruim');
    return false;
  });

  // evento do dia
  e.evento = Math.random() < 0.3 ? sortear(EVENTOS) : null;
  if (e.evento) noticiar(e, e.evento.texto, 'info');

  if (e.dia % 7 === 0) fecharSemana(e);
  else if (Math.random() < 0.4) {
    renovarOfertas(e, 2);
  }
}

function fecharSemana(e: Estado) {
  const semana = e.dia / 7; // semana que acabou
  const medias = e.canais.map((c) => ({ c, media: c.horasMedidas ? c.somaPontos / c.horasMedidas : 0 }));
  const ordem = [...medias].sort((a, b) => b.media - a.media);
  const resumo: Record<string, { pontos: number; caixa: number; resultado: number; prestigio: number }> = {};

  ordem.forEach(({ c, media }, pos) => {
    // custos fixos
    if (c.tipo === 'aberta') lancar(c, 'custosFixos', -(FIXO_ABERTA + Math.round(c.cobertura * 600_000)));
    else {
      lancar(c, 'custosFixos', -FIXO_CABO);
      lancar(c, 'assinaturas', Math.round(c.assinantes * 45_000));
      c.assinantes = limitar(c.assinantes * (1 + (c.prestigio - 45) / 800 + (media - 1.5) / 200), 2, 40);
    }
    if (c.emprestimo > 0) lancar(c, 'juros', -Math.round(c.emprestimo * 0.02));

    // prestígio pela posição e pela qualidade média da grade
    c.prestigio = limitar(c.prestigio + [3, 1, 0, -1][pos] + qualidadeGrade(e, c), 0, 100);

    const resultado = Object.values(c.fin).reduce((a, b) => a + (b || 0), 0) - (c.fin.emprestimos || 0);
    resumo[c.id] = { pontos: Math.round(media * 100) / 100, caixa: c.caixa, resultado, prestigio: c.prestigio };
    if (c.jogador) {
      noticiar(e, `Semana ${semana} fechada: você ficou em ${pos + 1}º lugar com média de ${media.toFixed(1)} pontos. Resultado: ${dinheiro(resultado)}.`, pos === 0 ? 'bom' : 'info');
    }
    c.somaPontos = 0;
    c.horasMedidas = 0;
    c.fin = {};
  });

  e.historico.push({ semana, canais: resumo });
  if (e.historico.length > 30) e.historico.shift();

  // rivais renovam o acervo e a grade
  e.canais.filter((c) => !c.jogador).forEach((c) => {
    c.acervo = c.acervo.filter((i) => i.restantes !== 0);
    const novos = entre(3, 6);
    for (let i = 0; i < novos; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 25, qMax: 92 }));
    if (c.acervo.length > 30) c.acervo.splice(0, c.acervo.length - 30);
    montarGradeAuto(e, c, false);
  });

  renovarMercado(e, false);
  renovarOfertas(e);
}

function qualidadeGrade(e: Estado, c: Canal) {
  const ids = new Set<string>();
  c.grade.forEach((dia) => dia.forEach((cel) => cel && ids.add(cel.p)));
  if (!ids.size) return -2;
  let soma = 0;
  ids.forEach((id) => { soma += e.programas[id]?.qualidade || 0; });
  const media = soma / ids.size;
  return media >= 70 ? 1 : media < 40 ? -1 : 0;
}

// ---------- mercado e contratos ----------
function renovarMercado(e: Estado, inicial: boolean) {
  const manter = inicial ? [] : e.mercado.filter(() => Math.random() < 0.5);
  const novos: string[] = [];
  const quantidade = 24 - manter.length;
  // garante variedade: alguns programas da casa sempre disponíveis
  const casa: GeneroId[] = ['telejornal', 'auditorio', 'esporte', 'talkshow', 'culinaria', 'humor'];
  for (let i = 0; i < quantidade; i++) {
    const g = i < 4 ? sortear(casa) : undefined;
    novos.push(criarPrograma(e, g).id);
  }
  // limpa programas que ninguém tem
  const emUso = new Set<string>([...manter, ...novos]);
  e.canais.forEach((c) => c.acervo.forEach((i) => emUso.add(i.programaId)));
  Object.keys(e.programas).forEach((id) => { if (!emUso.has(id)) delete e.programas[id]; });
  e.mercado = [...manter, ...novos];
}

function renovarOfertas(e: Estado, quantas = 5) {
  const eu = jogadorDe(e);
  const media = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 2;
  const novas: Contrato[] = [];
  for (let i = 0; i < quantas; i++) {
    const faixa = sortear(['manha', 'tarde', 'nobre', 'nobre', 'noite'] as FaixaId[]);
    const base = { manha: 1.2, tarde: 1.6, nobre: 3.2, noite: 1.8 }[faixa];
    const minPontos = Math.max(0.5, Math.round(base * (0.6 + Math.random() * 1.2) * Math.max(0.6, media / 2) * 10) / 10);
    const total = entre(3, 10);
    const valor = Math.round((10_000 + minPontos * 9_000 * FAIXAS[faixa].preco) / 1000) * 1000;
    novas.push({
      id: novoId(e, 'k'), anunciante: sortear(ANUNCIANTES), faixa, minPontos, total, feitos: 0, valor,
      multa: Math.round((valor * total * 0.4) / 1000) * 1000, prazoDia: e.dia + entre(5, 12),
    });
  }
  e.ofertas = [...novas, ...e.ofertas].slice(0, 8);
}

// ---------- ações do jogador ----------
export function comprar(e: Estado, programaId: string): string | null {
  const eu = jogadorDe(e);
  const p = e.programas[programaId];
  if (!p || !e.mercado.includes(programaId)) return 'Programa indisponível.';
  if (p.formato !== 'casa') {
    if (eu.caixa < p.preco) return 'Caixa insuficiente.';
    lancar(eu, 'licencas', -p.preco);
  }
  adicionarAoAcervo(eu, p);
  e.mercado = e.mercado.filter((id) => id !== programaId);
  noticiar(e, p.formato === 'casa' ? `Você contratou a produção de "${p.titulo}".` : `Você comprou "${p.titulo}" por ${dinheiro(p.preco)}.`, 'bom');
  return null;
}

export function descartar(e: Estado, programaId: string) {
  removerDoAcervo(jogadorDe(e), programaId);
}

export function aceitarContrato(e: Estado, id: string): string | null {
  const eu = jogadorDe(e);
  if (eu.contratos.length >= 6) return 'Máximo de 6 contratos ativos.';
  const k = e.ofertas.find((o) => o.id === id);
  if (!k) return 'Oferta expirada.';
  e.ofertas = e.ofertas.filter((o) => o.id !== id);
  eu.contratos.push(k);
  noticiar(e, `Contrato fechado com ${k.anunciante}.`, 'info');
  return null;
}

function limparBloco(c: Canal, dia: number, slot: number) {
  const cel = c.grade[dia][slot];
  if (!cel) return;
  const inicio = slot - cel.parte;
  for (let s = inicio; s < SLOTS.length; s++) {
    const atual = c.grade[dia][s];
    if (!atual || atual.p !== cel.p || atual.parte !== s - inicio) break;
    c.grade[dia][s] = null;
  }
}

export function colocar(e: Estado, c: Canal, dia: number, slot: number, programaId: string) {
  const p = e.programas[programaId];
  if (!p) return;
  const dur = Math.min(p.duracao, SLOTS.length - slot);
  for (let k = 0; k < dur; k++) limparBloco(c, dia, slot + k);
  for (let k = 0; k < dur; k++) c.grade[dia][slot + k] = { p: programaId, parte: k };
}

export function remover(e: Estado, c: Canal, dia: number, slot: number) {
  limparBloco(c, dia, slot);
}

export function copiarDia(c: Canal, dia: number) {
  const modelo = c.grade[dia].map((cel) => (cel ? { ...cel } : null));
  for (let d = 0; d < 7; d++) if (d !== dia) c.grade[d] = modelo.map((cel) => (cel ? { ...cel } : null));
}

export function limparDia(c: Canal, dia: number) {
  c.grade[dia] = SLOTS.map(() => null);
}

/** Monta a grade automaticamente: escolhe o melhor programa disponível para cada horário. */
export function montarGradeAuto(e: Estado, c: Canal, somenteVazios: boolean, dias = [0, 1, 2, 3, 4, 5, 6]) {
  dias.forEach((d) => {
    if (!somenteVazios) c.grade[d] = SLOTS.map(() => null);
    const usadosHoje = new Set<string>();
    for (let s = 0; s < SLOTS.length; s++) {
      if (c.grade[d][s]) continue;
      const h = SLOTS[s];
      let melhor: { id: string; nota: number } | null = null;
      c.acervo.forEach((item) => {
        const p = e.programas[item.programaId];
        if (!p) return;
        if (usadosHoje.has(p.id) && p.formato !== 'casa') return;
        if (p.formato === 'filme' && item.frescor < 0.5) return;
        if (violaClassificacao(c, p, h)) return;
        const livre = Array.from({ length: p.duracao }, (_, k) => s + k < SLOTS.length && !c.grade[d][s + k]).every(Boolean);
        if (!livre) return;
        let nota = encaixe(e, c, p, item, h) + Math.random() * 0.3;
        if (usadosHoje.has(p.id)) nota *= 0.6;
        if (!melhor || nota > melhor.nota) melhor = { id: p.id, nota };
      });
      const escolhido = melhor as { id: string; nota: number } | null;
      if (escolhido) {
        colocar(e, c, d, s, escolhido.id);
        usadosHoje.add(escolhido.id);
      }
    }
  });
}

export function expandirSinal(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (eu.tipo !== 'aberta') return 'Só TV aberta tem antenas.';
  if (eu.cobertura >= 1) return 'Cobertura já é total.';
  if (eu.caixa < CUSTO_SINAL) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -CUSTO_SINAL);
  eu.cobertura = Math.min(1, Math.round((eu.cobertura + 0.1) * 100) / 100);
  noticiar(e, `Novas antenas! Seu sinal agora cobre ${Math.round(eu.cobertura * 100)}% do país.`, 'bom');
  return null;
}

export const CUSTO_CAMPANHA = 800_000;
export function campanhaAssinantes(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (eu.tipo !== 'cabo') return 'Só para TV a cabo.';
  if (eu.caixa < CUSTO_CAMPANHA) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -CUSTO_CAMPANHA);
  const ganho = 1 + Math.random() * 1.5;
  eu.assinantes = Math.min(40, eu.assinantes + ganho);
  noticiar(e, `Campanha de assinaturas trouxe ${ganho.toFixed(1)} milhão de novos assinantes.`, 'bom');
  return null;
}

export function emprestimo(e: Estado, valor: number): string | null {
  const eu = jogadorDe(e);
  if (valor > 0 && eu.emprestimo + valor > 5_000_000) return 'Limite de empréstimo: R$ 5 mi.';
  if (valor < 0 && (eu.emprestimo < -valor || eu.caixa < -valor)) return 'Não é possível pagar esse valor.';
  eu.emprestimo += valor;
  lancar(eu, 'emprestimos', valor);
  return null;
}

export const CUSTO_EXPANSAO = CUSTO_SINAL;
