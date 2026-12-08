// Motor de simulação do TVerso (single player: você contra emissoras da máquina).
// Todas as funções recebem uma cópia do estado e a alteram diretamente.
import {
  ANUNCIANTES, CARREGAMENTO_CABO, EVENTOS, FAIXAS, GENEROS, NUMEROS_CANAL, POP, PRECO_MILHAO, REGIOES, RIVAIS, SLOTS,
  TRANSMISSORES, TV_LIGADA, bonusConcessao, entre, faixaDaHora, gerarPrograma, limitar, mixPublico, precoConcessao, sortear, dinheiro,
} from './dados';
import type { Canal, Categoria, Celula, Contrato, Estado, FaixaId, GeneroId, ItemAcervo, Noticia, Post, Programa, TipoEmissora } from './tipos';

export const VERSAO = 2;
const OUTROS = 0.35; // concorrência de "outras coisas" (streaming, TV desligada…)
const FIXO_ABERTA = 450_000;
const FIXO_CABO = 350_000;
const CUSTO_SINAL = 1_200_000;
const LIMITE_FALENCIA = -2_000_000;
const ASSINATURA = 600_000; // receita semanal por milhão de assinantes (repasse da operadora)
export const MIN_GRADE = 70; // horários preenchidos na semana para poder entrar no ar (de 140)

// ---------- tempo e utilidades ----------
export const semanaDe = (e: Estado) => Math.floor(e.dia / 7) + 1;
export const diaSemana = (e: Estado) => e.dia % 7;
export const slotDaHora = (h: number) => SLOTS.indexOf(h);
export const noAr = (h: number) => slotDaHora(h) >= 0;
export const jogadorDe = (e: Estado) => e.canais.find((c) => c.jogador)!;
/** Tamanho do mercado em relação ao Rio de Janeiro: multiplica preços, custos e valores. */
export const fator = (e: Estado) => e.pop / POP;
export const temAberta = (c: Canal) => c.tipo === 'aberta' || c.tipo === 'dupla';
export const temCabo = (c: Canal) => c.tipo === 'cabo' || c.tipo === 'dupla';
export const NOME_TIPO: Record<TipoEmissora, string> = { aberta: 'TV aberta', cabo: 'TV a cabo', dupla: 'Aberta + cabo' };

const novoId = (e: Estado, prefixo: string) => `${prefixo}${++e.seq}`;
const mil = (v: number) => Math.round(v / 1000) * 1000;

export function noticiar(e: Estado, texto: string, tipo: Noticia['tipo'] = 'info') {
  e.noticias.unshift({ id: novoId(e, 'n'), dia: e.dia, hora: e.hora, texto, tipo });
  if (e.noticias.length > 40) e.noticias.length = 40;
}

function lancar(c: Canal, cat: Categoria, valor: number) {
  c.caixa += valor;
  c.fin[cat] = (c.fin[cat] || 0) + valor;
}

/** Fração do público da região que a emissora alcança. */
export function alcance(e: Estado, c: Canal) {
  if (!c.noAr) return 0;
  const cabo = c.assinantes / e.pop;
  if (c.tipo === 'aberta') return c.cobertura;
  if (c.tipo === 'cabo') return cabo;
  return Math.min(1, c.cobertura + cabo * 0.5);
}

// ---------- criação ----------
function gradeVazia(): (Celula | null)[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: SLOTS.length }, () => null));
}

function novoCanal(id: string, nome: string, cor: string, tipo: TipoEmissora, jogador: boolean, f: number): Canal {
  return {
    id, nome, cor, tipo, jogador, numero: 0,
    noAr: !jogador, concessao: !jogador, transmissor: jogador ? null : 'pro', contratoCabo: false,
    caixa: mil((jogador ? 6_000_000 : 3_000_000) * f),
    prestigio: jogador ? 25 : entre(35, 55),
    cobertura: jogador ? 0 : 0.6,
    assinantes: 0,
    acervo: [], grade: gradeVazia(), nivelComercial: 1, contratos: [], emprestimo: 0,
    somaPontos: 0, horasMedidas: 0, fin: {},
  };
}

function adicionarAoAcervo(c: Canal, p: Programa) {
  c.acervo.push({ programaId: p.id, restantes: p.exibicoes, episodio: 1, frescor: 1, exibidos: 0 });
}

function criarPrograma(e: Estado, genero?: GeneroId, opcoes: { qMin?: number; qMax?: number } = {}) {
  const p = gerarPrograma(novoId(e, 'p'), genero, { ...opcoes, fator: fator(e) });
  e.programas[p.id] = p;
  return p;
}

export interface ConfigJogo { nome: string; cor: string; tipo: TipoEmissora; regiao: string; logo?: string }

export function novoJogo(cfg: ConfigJogo): Estado {
  const regiao = REGIOES.find((r) => r.id === cfg.regiao) || REGIOES[1];
  const e: Estado = {
    versao: VERSAO, modo: 'single', regiao: regiao.id, pop: regiao.pop,
    dia: 0, hora: 6, velocidade: 1, canais: [], programas: {}, mercado: [], ofertas: [],
    audHoje: SLOTS.map(() => null), audOntem: SLOTS.map(() => null), historico: [], noticias: [],
    evento: null, falido: false, seq: 0,
  };
  const f = fator(e);
  const eu = novoCanal('jogador', cfg.nome, cfg.cor, cfg.tipo, true, f);
  eu.logo = cfg.logo;
  e.canais.push(eu);

  const numeros = [4, 7, 11];
  RIVAIS.forEach((r, i) => {
    const c = novoCanal(`ia${i}`, r.nome, r.cor, r.tipo, false, f);
    c.numero = numeros[i];
    e.canais.push(c);
  });

  e.canais.filter((c) => !c.jogador).forEach((c) => {
    for (let i = 0; i < 22; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 20, qMax: 85 }));
    (['telejornal', 'infantil', 'novela'] as GeneroId[]).forEach((g) => adicionarAoAcervo(c, criarPrograma(e, g)));
    montarGradeAuto(e, c, false);
  });

  renovarMercado(e, true);
  renovarOfertas(e);
  noticiar(e, `${cfg.nome} foi fundada em ${regiao.nome}! Ainda está fora do ar: siga os passos da implantação.`, 'bom');
  calcularHora(e);
  return e;
}

// ---------- implantação (antes de entrar no ar) ----------
export function numerosLivres(e: Estado) {
  const usados = new Set(e.canais.filter((c) => c.concessao).map((c) => c.numero));
  return NUMEROS_CANAL.filter((n) => !usados.has(n));
}

export const horariosPreenchidos = (c: Canal) => c.grade.reduce((t, dia) => t + dia.filter(Boolean).length, 0);

export function requisitos(e: Estado) {
  const eu = jogadorDe(e);
  const lista: { id: string; nome: string; ok: boolean; detalhe: string }[] = [];
  if (temAberta(eu)) {
    lista.push({ id: 'concessao', nome: 'Concessão de canal', ok: eu.concessao, detalhe: eu.concessao ? `Canal ${eu.numero}` : 'Escolha um número de canal livre na região' });
    const t = TRANSMISSORES.find((x) => x.id === eu.transmissor);
    lista.push({ id: 'transmissor', nome: 'Transmissor', ok: !!t, detalhe: t ? t.nome : 'Compre um transmissor' });
  }
  if (temCabo(eu)) {
    lista.push({ id: 'cabo', nome: 'Contrato com a operadora de cabo', ok: eu.contratoCabo, detalhe: eu.contratoCabo ? 'Seu canal está no pacote' : 'Pague o carregamento para entrar no pacote' });
  }
  const h = horariosPreenchidos(eu);
  lista.push({ id: 'grade', nome: 'Grade mínima', ok: h >= MIN_GRADE, detalhe: `${h}/${MIN_GRADE} horários preenchidos na semana` });
  return lista;
}

export function comprarConcessao(e: Estado, numero: number): string | null {
  const eu = jogadorDe(e);
  if (!temAberta(eu)) return 'Só emissoras de TV aberta precisam de concessão.';
  if (eu.concessao) return 'Você já tem uma concessão.';
  if (!numerosLivres(e).includes(numero)) return 'Esse canal já tem dono.';
  const preco = mil(precoConcessao(numero) * fator(e));
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  eu.concessao = true;
  eu.numero = numero;
  if (eu.transmissor) eu.cobertura += bonusConcessao(numero);
  noticiar(e, `Concessão do canal ${numero} aprovada por ${dinheiro(preco)}.`, 'bom');
  return null;
}

export function comprarTransmissor(e: Estado, id: string): string | null {
  const eu = jogadorDe(e);
  const t = TRANSMISSORES.find((x) => x.id === id);
  if (!t || !temAberta(eu)) return 'Indisponível.';
  if (eu.transmissor) return 'Você já tem um transmissor. Amplie o sinal em Finanças.';
  const preco = mil(t.preco * fator(e));
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  eu.transmissor = t.id;
  eu.cobertura = t.cobertura + (eu.concessao ? bonusConcessao(eu.numero) : 0);
  noticiar(e, `${t.nome} instalado: cobertura de ${Math.round(eu.cobertura * 100)}% da região.`, 'bom');
  return null;
}

export const precoCarregamento = (e: Estado) => mil(CARREGAMENTO_CABO * fator(e));

export function contratarOperadora(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (!temCabo(eu)) return 'Só emissoras a cabo precisam de operadora.';
  if (eu.contratoCabo) return 'Contrato já assinado.';
  const preco = precoCarregamento(e);
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  eu.contratoCabo = true;
  if (!temAberta(eu)) eu.numero = entre(30, 99);
  eu.assinantes = Math.round(e.pop * 0.25 * 100) / 100;
  noticiar(e, `Contrato de carregamento assinado: seu canal entra no pacote de ${eu.assinantes.toFixed(1)} mi de assinantes.`, 'bom');
  return null;
}

export function colocarNoAr(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (eu.noAr) return 'Já está no ar.';
  const falta = requisitos(e).filter((r) => !r.ok);
  if (falta.length) return `Falta: ${falta.map((r) => r.nome).join(', ')}.`;
  eu.noAr = true;
  noticiar(e, `📡 ${eu.nome} entrou no ar! Boa sorte na disputa pela audiência.`, 'bom');
  return null;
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

/** Problemas de classificação indicativa (vale para quem tem sinal aberto). */
export function violaClassificacao(c: Canal, p: Programa, h: number) {
  if (!temAberta(c)) return false;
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
  const f = fator(e);

  const emCena = e.canais.map((c) => (c.noAr ? celulaEm(e, c, d, slot) : null));
  const aud: number[] = e.canais.map(() => 0);

  for (let pub = 0; pub < 4; pub++) {
    const espectadores = e.pop * tv * mix[pub];
    const atr = e.canais.map((c, i) => (c.noAr ? Math.pow(atratividade(e, c, emCena[i]?.p || null, emCena[i]?.item || null, h, pub), 2) : 0));
    const soma = atr.reduce((a, b) => a + b, 0) + OUTROS * OUTROS;
    e.canais.forEach((c, i) => { aud[i] += espectadores * (atr[i] / soma) * alcance(e, c); });
  }

  const registro: Record<string, number> = {};
  e.canais.forEach((c, i) => {
    if (!c.noAr) return;
    const pontos = (aud[i] / e.pop) * 100;
    registro[c.id] = Math.round(pontos * 10) / 10;
    c.somaPontos += pontos;
    c.horasMedidas++;

    const precoFaixa = FAIXAS[faixaDaHora(h)].preco;
    const receita = aud[i] * PRECO_MILHAO * precoFaixa * [0.5, 1, 1.5][c.nivelComercial] * (c.tipo === 'cabo' ? 0.6 : 1);
    lancar(c, 'comerciais', Math.round(receita));

    const atual = emCena[i];
    if (atual) exibir(e, c, atual.cel, atual.p, atual.item, h, f);
    if (c.jogador) cumprirContratos(e, c, pontos, h);
  });
  e.audHoje[slot] = registro;
  if (Math.random() < 0.35) postRobo(e, d, slot, registro);
}

// ---------- rede social do single player (robôs) ----------
const FAS = ['ana_noveleira', 'carlos.tv', 'zeca_controle', 'bia_maratona', 'tio_do_sofa', 'lu_series', 'pedro_zap', 'dona_cida', 'gui_gamer', 'mari_critica'];
const AVATARES = ['👩', '🧔', '👴', '👧', '👨‍🦱', '👩‍🦰', '🧑', '👵', '🧒', '👩‍💼'];

function postar(e: Estado, p: Omit<Post, 'id' | 'dia' | 'hora'>) {
  if (!e.social) e.social = [];
  e.social.unshift({ ...p, id: novoId(e, 's'), dia: e.dia, hora: e.hora });
  if (e.social.length > 60) e.social.length = 60;
}

function postRobo(e: Estado, d: number, slot: number, aud: Record<string, number>) {
  const noAr = e.canais.filter((c) => c.noAr);
  if (!noAr.length) return;
  const lider = [...noAr].sort((a, b) => (aud[b.id] || 0) - (aud[a.id] || 0))[0];
  const alvo = Math.random() < 0.5 ? lider : sortear(noAr);
  const cel = celulaEm(e, alvo, d, slot);
  const i = entre(0, FAS.length - 1);
  if (!alvo.jogador && Math.random() < 0.3) {
    postar(e, { autor: alvo.nome, avatar: '📺', curtidas: entre(5, 400), texto: cel ? `Agora na ${alvo.nome}: ${cel.p.titulo}! ${GENEROS[cel.p.genero].emoji} Não perca!` : `Fique ligado na ${alvo.nome}, a emissora que mais cresce!` });
    return;
  }
  if (!cel) return;
  const bom = cel.p.qualidade >= 60;
  const frases = bom
    ? [`Que programa bom é "${cel.p.titulo}" na ${alvo.nome}! 👏`, `Ninguém tira "${cel.p.titulo}" de mim 😍`, `${alvo.nome} acertou demais com "${cel.p.titulo}"`, `Melhor coisa da TV agora: "${cel.p.titulo}"`]
    : [`Sério que a ${alvo.nome} tá passando "${cel.p.titulo}" de novo? 😴`, `"${cel.p.titulo}" é fraquinho...`, `Trocando de canal, "${cel.p.titulo}" não dá 🙄`];
  postar(e, { autor: FAS[i], avatar: AVATARES[i], curtidas: entre(0, 120), texto: sortear(frases) });
}

export function publicarNoSocial(e: Estado, texto: string, autor: string) {
  const limpo = texto.trim().slice(0, 500);
  if (!limpo) return 'Escreva algo.';
  const eu = jogadorDe(e);
  postar(e, { autor, avatar: '⭐', texto: limpo, curtidas: entre(0, 5 + Math.round(eu.prestigio)), eu: true });
  return null;
}

function exibir(e: Estado, c: Canal, cel: Celula, p: Programa, item: ItemAcervo, h: number, f: number) {
  if (p.formato === 'casa') {
    lancar(c, 'producao', -Math.round(p.preco * (c.tipo === 'cabo' ? 0.5 : 1))); // canal fechado produz mais barato
    item.frescor = Math.max(0.3, item.frescor - 0.02);
  }
  if (cel.parte !== 0) return; // só conta no início do bloco
  item.exibidos++;
  if (violaClassificacao(c, p, h)) {
    const multa = mil(50_000 * f);
    lancar(c, 'multas', -multa);
    c.prestigio = Math.max(0, c.prestigio - 1);
    if (c.jogador) noticiar(e, `Multa de ${dinheiro(multa)}: "${p.titulo}" (${p.classificacao} anos) exibido fora do horário permitido.`, 'ruim');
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
  if (eu.caixa < LIMITE_FALENCIA * fator(e)) {
    e.falido = true;
    e.velocidade = 0;
    noticiar(e, 'Sua emissora faliu. O caixa ficou negativo demais.', 'ruim');
  }
}

function novoDia(e: Estado) {
  e.audOntem = e.audHoje;
  e.audHoje = SLOTS.map(() => null);
  e.dia++;

  e.canais.forEach((c) => c.acervo.forEach((i) => { i.frescor = Math.min(1, i.frescor + 0.06); }));

  const eu = jogadorDe(e);
  eu.contratos = eu.contratos.filter((k) => {
    if (e.dia <= k.prazoDia) return true;
    lancar(eu, 'multas', -k.multa);
    eu.prestigio = Math.max(0, eu.prestigio - 2);
    noticiar(e, `Contrato com ${k.anunciante} venceu sem ser cumprido (${k.feitos}/${k.total}). Multa de ${dinheiro(k.multa)}.`, 'ruim');
    return false;
  });

  e.evento = Math.random() < 0.3 ? sortear(EVENTOS) : null;
  if (e.evento) noticiar(e, e.evento.texto, 'info');

  if (e.dia % 7 === 0) fecharSemana(e);
  else if (Math.random() < 0.4) renovarOfertas(e, 2);
}

function fecharSemana(e: Estado) {
  const semana = e.dia / 7;
  const f = fator(e);
  const noArLista = e.canais.filter((c) => c.noAr);
  const ordem = noArLista.map((c) => ({ c, media: c.horasMedidas ? c.somaPontos / c.horasMedidas : 0 })).sort((a, b) => b.media - a.media);
  const resumo: Record<string, { pontos: number; caixa: number; resultado: number; prestigio: number }> = {};

  ordem.forEach(({ c, media }, pos) => {
    if (temAberta(c)) lancar(c, 'custosFixos', -mil((FIXO_ABERTA + c.cobertura * 600_000) * f));
    if (temCabo(c)) {
      lancar(c, 'custosFixos', -mil(FIXO_CABO * f * (c.tipo === 'dupla' ? 0.5 : 1)));
      lancar(c, 'assinaturas', Math.round(c.assinantes * ASSINATURA * (c.tipo === 'dupla' ? 0.5 : 1)));
      c.assinantes = limitar(c.assinantes * (1 + (c.prestigio - 45) / 800 + (media - 1.5) / 200), e.pop * 0.03, e.pop * 0.66);
    }
    c.prestigio = limitar(c.prestigio + [3, 1, 0, -1][Math.min(pos, 3)] + qualidadeGrade(e, c), 0, 100);
  });

  e.canais.forEach((c) => {
    if (c.emprestimo > 0) lancar(c, 'juros', -Math.round(c.emprestimo * 0.02));
    const media = c.horasMedidas ? c.somaPontos / c.horasMedidas : 0;
    const resultado = Object.values(c.fin).reduce((a, b) => a + (b || 0), 0) - (c.fin.emprestimos || 0);
    resumo[c.id] = { pontos: Math.round(media * 100) / 100, caixa: c.caixa, resultado, prestigio: c.prestigio };
    if (c.jogador) {
      const pos = ordem.findIndex((o) => o.c.id === c.id);
      noticiar(e, c.noAr
        ? `Semana ${semana} fechada: você ficou em ${pos + 1}º lugar com média de ${media.toFixed(1)} pontos. Resultado: ${dinheiro(resultado)}.`
        : `Semana ${semana} fechada. Sua emissora ainda está fora do ar.`, pos === 0 ? 'bom' : 'info');
    }
    c.somaPontos = 0;
    c.horasMedidas = 0;
    c.fin = {};
  });

  e.historico.push({ semana, canais: resumo });
  if (e.historico.length > 30) e.historico.shift();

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
  const quantidade = 26 - manter.length;
  const casa: GeneroId[] = ['telejornal', 'auditorio', 'esporte', 'talkshow', 'culinaria', 'humor'];
  for (let i = 0; i < quantidade; i++) {
    const g = i < (inicial ? 8 : 4) ? casa[i % casa.length] : undefined;
    novos.push(criarPrograma(e, g).id);
  }
  const emUso = new Set<string>([...manter, ...novos]);
  e.canais.forEach((c) => c.acervo.forEach((i) => emUso.add(i.programaId)));
  Object.keys(e.programas).forEach((id) => { if (!emUso.has(id)) delete e.programas[id]; });
  e.mercado = [...manter, ...novos];
}

function renovarOfertas(e: Estado, quantas = 5) {
  const eu = jogadorDe(e);
  const media = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 2;
  const f = fator(e);
  const novas: Contrato[] = [];
  for (let i = 0; i < quantas; i++) {
    const faixa = sortear(['manha', 'tarde', 'nobre', 'nobre', 'noite'] as FaixaId[]);
    const base = { manha: 1.2, tarde: 1.6, nobre: 3.2, noite: 1.8 }[faixa];
    const minPontos = Math.max(0.5, Math.round(base * (0.6 + Math.random() * 1.2) * Math.max(0.6, media / 2) * 10) / 10);
    const total = entre(3, 10);
    const valor = mil((10_000 + minPontos * 9_000 * FAIXAS[faixa].preco) * f);
    novas.push({
      id: novoId(e, 'k'), anunciante: sortear(ANUNCIANTES), faixa, minPontos, total, feitos: 0, valor,
      multa: mil(valor * total * 0.4), prazoDia: e.dia + entre(5, 12),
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
  if (!eu.noAr) return 'Coloque a emissora no ar antes de fechar patrocínios.';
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

export const custoExpansao = (e: Estado) => mil(CUSTO_SINAL * fator(e));
export function expandirSinal(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (!temAberta(eu) || !eu.transmissor) return 'Instale um transmissor primeiro.';
  if (eu.cobertura >= 1) return 'Cobertura já é total.';
  const preco = custoExpansao(e);
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  eu.cobertura = Math.min(1, Math.round((eu.cobertura + 0.1) * 100) / 100);
  noticiar(e, `Novas antenas! Seu sinal agora cobre ${Math.round(eu.cobertura * 100)}% da região.`, 'bom');
  return null;
}

export const custoCampanha = (e: Estado) => mil(800_000 * fator(e));
export function campanhaAssinantes(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (!temCabo(eu) || !eu.contratoCabo) return 'Assine o contrato com a operadora primeiro.';
  const preco = custoCampanha(e);
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  const ganho = e.pop * (0.02 + Math.random() * 0.04);
  eu.assinantes = Math.min(e.pop * 0.66, eu.assinantes + ganho);
  noticiar(e, `Campanha de assinaturas trouxe ${ganho.toFixed(2)} mi de novos assinantes.`, 'bom');
  return null;
}

export const passoEmprestimo = (e: Estado) => mil(1_000_000 * fator(e));
export function emprestimo(e: Estado, valor: number): string | null {
  const eu = jogadorDe(e);
  if (valor > 0 && eu.emprestimo + valor > 5 * passoEmprestimo(e) + 1) return `Limite de empréstimo: ${dinheiro(5 * passoEmprestimo(e))}.`;
  if (valor < 0 && (eu.emprestimo < -valor - 1 || eu.caixa < -valor)) return 'Não é possível pagar esse valor.';
  eu.emprestimo += valor;
  lancar(eu, 'emprestimos', valor);
  return null;
}

export function trocarLogo(e: Estado, logo: string | undefined) {
  jogadorDe(e).logo = logo;
}
