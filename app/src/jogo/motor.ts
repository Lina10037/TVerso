// Motor de simulação do TVerso — v3: tempo real e grade em minutos.
// O jogo segue o relógio do mundo real no fuso da região. Cada programa tem a sua
// duração real e os intervalos comerciais ocupam minutos da grade.
// Todas as funções recebem uma cópia do estado e a alteram diretamente.
import {
  ANUNCIANTES, CARREGAMENTO_CABO, EVENTOS, FAIXAS, GENEROS, NUMEROS_CANAL, POP, PRECO_MILHAO, REGIOES, RIVAIS,
  TRANSMISSORES, TV_LIGADA, bonusConcessao, entre, faixaDaHora, gerarPrograma, limitar, mixPublico, precoConcessao, sortear, dinheiro,
} from './dados';
import { agoraNaRegiao, diaDaSemana, hhmm, segundaDe } from './tempo';
import { diaDaProdutora, registrarAudienciaProducao, rodadaDeOfertas, semanaDaProdutora } from './produtoraSingle';
import type { Canal, Categoria, Contrato, Estado, FaixaId, GeneroId, ItemAcervo, ItemGrade, Noticia, Post, Programa, TipoEmissora } from './tipos';

export const VERSAO = 3;
const OUTROS = 0.35; // concorrência de "outras coisas" (streaming, TV desligada…)
const FIXO_ABERTA = 450_000;
const FIXO_CABO = 350_000;
const CUSTO_SINAL = 1_200_000;
const LIMITE_FALENCIA = -2_000_000;
const ASSINATURA = 600_000; // receita semanal por milhão de assinantes
const MAX_ATRASO = 3 * 1440; // ao voltar ao jogo, simula no máximo 3 dias
const LIMITE_COMERCIAL = 12; // minutos de intervalo por hora sem irritar o público
export const MIN_GRADE = 7 * 12 * 60; // minutos de programas na semana para entrar no ar (12h/dia)
export const DIA_MIN = 1440;

// ---------- tempo e utilidades ----------
export const diaSemana = (e: Estado) => diaDaSemana(e.dia);
export const semanaDe = (e: Estado) => Math.floor((e.dia - e.semanaInicio) / 7) + 1;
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

// ---------- grade (linha do tempo) ----------
/** Minuto de início de cada item do dia. */
export function inicios(itens: ItemGrade[]) {
  const r: number[] = [];
  let t = 0;
  for (const it of itens) { r.push(t); t += it.dur; }
  return r;
}
export const totalDia = (itens: ItemGrade[]) => itens.reduce((t, it) => t + it.dur, 0);

/** O que a emissora está exibindo num minuto do dia (ou null se a grade acabou). */
export function itemNoMinuto(e: Estado, c: Canal, dia: number, minuto: number) {
  const itens = c.grade[dia];
  let t = 0;
  for (let idx = 0; idx < itens.length; idx++) {
    const it = itens[idx];
    if (minuto < t + it.dur) {
      const p = it.p ? e.programas[it.p] || null : null;
      const item = it.p ? c.acervo.find((i) => i.programaId === it.p) || null : null;
      return { it, idx, ini: t, fim: t + it.dur, p, item };
    }
    t += it.dur;
  }
  return null;
}

/** Programa anterior a um item (para o intervalo herdar o público). */
function programaAntes(e: Estado, c: Canal, dia: number, idx: number) {
  for (let i = idx - 1; i >= 0; i--) {
    const it = c.grade[dia][i];
    if (it.tipo === 'prog' && it.p) {
      const p = e.programas[it.p];
      const item = c.acervo.find((x) => x.programaId === it.p);
      return p && item ? { p, item } : null;
    }
    if (it.tipo === 'local') return null;
  }
  return null;
}

/** Minutos de intervalo comercial na última hora (para medir a saturação). */
function minutosComerciaisNaHora(c: Canal, dia: number, minuto: number) {
  const ini = inicios(c.grade[dia]);
  let total = 0;
  c.grade[dia].forEach((it, i) => {
    if (it.tipo !== 'intervalo') return;
    const a = Math.max(ini[i], minuto - 59);
    const b = Math.min(ini[i] + it.dur - 1, minuto);
    if (b >= a) total += b - a + 1;
  });
  return total;
}

export const minutosProgramados = (c: Canal) =>
  c.grade.reduce((t, dia) => t + dia.reduce((s, it) => s + (it.tipo === 'prog' ? it.dur : 0), 0), 0);

function novoItem(e: Estado, tipo: ItemGrade['tipo'], dur: number, p?: string): ItemGrade {
  return { id: novoId(e, 'g'), tipo, dur, p };
}

export function inserirPrograma(e: Estado, c: Canal, dia: number, pos: number, programaId: string) {
  const p = e.programas[programaId];
  if (!p) return 'Programa não encontrado.';
  c.grade[dia].splice(pos, 0, novoItem(e, 'prog', p.duracao, p.id));
  return null;
}
export function inserirIntervalo(e: Estado, c: Canal, dia: number, pos: number, dur = 3) {
  c.grade[dia].splice(pos, 0, novoItem(e, 'intervalo', limitar(dur, 1, 15)));
  return null;
}
export function inserirLocal(e: Estado, c: Canal, dia: number, pos: number, dur = 30) {
  c.grade[dia].splice(pos, 0, novoItem(e, 'local', limitar(dur, 5, 360)));
  return null;
}
export function removerItem(c: Canal, dia: number, idx: number) {
  c.grade[dia].splice(idx, 1);
}
export function moverItem(c: Canal, dia: number, idx: number, delta: number) {
  const alvo = idx + delta;
  const itens = c.grade[dia];
  if (alvo < 0 || alvo >= itens.length) return;
  [itens[idx], itens[alvo]] = [itens[alvo], itens[idx]];
}
export function ajustarDuracao(c: Canal, dia: number, idx: number, dur: number) {
  const it = c.grade[dia][idx];
  if (!it || it.tipo === 'prog') return;
  it.dur = it.tipo === 'intervalo' ? limitar(dur, 1, 15) : limitar(dur, 5, 360);
}
export function copiarDia(e: Estado, c: Canal, dia: number) {
  for (let d = 0; d < 7; d++) {
    if (d !== dia) c.grade[d] = c.grade[dia].map((it) => ({ ...it, id: novoId(e, 'g') }));
  }
}
export function limparDia(c: Canal, dia: number) {
  c.grade[dia] = [];
}

/** Monta a grade automaticamente com os programas do acervo, intervalos e preenchimento. */
export function montarGradeAuto(e: Estado, c: Canal, completar: boolean, dias = [0, 1, 2, 3, 4, 5, 6]) {
  dias.forEach((d) => {
    if (!completar) c.grade[d] = [];
    const itens = c.grade[d];
    let t = totalDia(itens);
    const usadosHoje = new Set(itens.filter((i) => i.p).map((i) => i.p!));
    let guarda = 0;
    while (t < DIA_MIN && guarda++ < 200) {
      const h = Math.floor(t / 60);
      let melhor: { id: string; nota: number; dur: number } | null = null;
      for (const item of c.acervo) {
        const p = e.programas[item.programaId];
        if (!p || t + p.duracao > DIA_MIN) continue;
        if (usadosHoje.has(p.id) && p.formato !== 'casa') continue;
        if (p.formato === 'filme' && item.frescor < 0.5) continue;
        if (violaClassificacao(c, p, h)) continue;
        let nota = encaixe(e, c, p, item, h) + Math.random() * 0.3;
        if (usadosHoje.has(p.id)) nota *= 0.6;
        if (!melhor || nota > melhor.nota) melhor = { id: p.id, nota, dur: p.duracao };
      }
      const escolhido = melhor as { id: string; nota: number; dur: number } | null;
      const madrugada = h >= 1 && h <= 5;
      if (escolhido && !(madrugada && c.jogador && escolhido.nota < 1.4)) {
        itens.push(novoItem(e, 'prog', escolhido.dur, escolhido.id));
        usadosHoje.add(escolhido.id);
        t += escolhido.dur;
        if (t < DIA_MIN) {
          const pausa = Math.min(limitar(Math.round(escolhido.dur * 0.18), 3, 12), DIA_MIN - t);
          itens.push(novoItem(e, 'intervalo', pausa));
          t += pausa;
        }
      } else {
        const dur = Math.min(madrugada ? 60 : 30, DIA_MIN - t);
        const ultimo = itens[itens.length - 1];
        if (ultimo?.tipo === 'local') ultimo.dur += dur;
        else itens.push(novoItem(e, 'local', dur));
        t += dur;
      }
    }
  });
}

// ---------- criação ----------
function gradeVazia(): ItemGrade[][] {
  return Array.from({ length: 7 }, () => []);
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

export function novoJogo(cfg: ConfigJogo, quando = new Date()): Estado {
  const regiao = REGIOES.find((r) => r.id === cfg.regiao) || REGIOES[1];
  const agora = agoraNaRegiao(regiao.id, quando);
  const e: Estado = {
    versao: VERSAO, modo: 'single', regiao: regiao.id, pop: regiao.pop,
    dia: agora.dia, minuto: agora.minuto, hora: Math.floor(agora.minuto / 60), semanaInicio: segundaDe(agora.dia),
    canais: [], programas: {}, mercado: [], ofertas: [],
    audHoje: Array.from({ length: 24 }, () => null), audOntem: Array.from({ length: 24 }, () => null),
    audAgora: {}, acumHora: { soma: {}, n: 0 },
    historico: [], noticias: [], evento: null, falido: false, seq: 0, social: [],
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
    for (let i = 0; i < 24; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 20, qMax: 85 }));
    (['telejornal', 'telejornal', 'infantil', 'novela', 'auditorio', 'talkshow'] as GeneroId[]).forEach((g) => adicionarAoAcervo(c, criarPrograma(e, g)));
    montarGradeAuto(e, c, false);
  });

  renovarMercado(e, true);
  renovarOfertas(e);
  noticiar(e, `${cfg.nome} foi fundada em ${regiao.nome}! Ainda está fora do ar: siga os passos da implantação.`, 'bom');
  calcularMinuto(e);
  return e;
}

// ---------- implantação (antes de entrar no ar) ----------
export function numerosLivres(e: Estado) {
  const usados = new Set(e.canais.filter((c) => c.concessao).map((c) => c.numero));
  return NUMEROS_CANAL.filter((n) => !usados.has(n));
}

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
  const m = minutosProgramados(eu);
  lista.push({ id: 'grade', nome: 'Grade mínima', ok: m >= MIN_GRADE, detalhe: `${Math.floor(m / 60)}h de ${MIN_GRADE / 60}h de programas na semana` });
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
  noticiar(e, `📡 ${eu.nome} entrou no ar às ${hhmm(e.minuto)}! Boa sorte na disputa pela audiência.`, 'bom');
  return null;
}

// ---------- atratividade e audiência ----------
export function atratividade(e: Estado, c: Canal, p: Programa | null, item: ItemAcervo | null, h: number, publico: number): number {
  if (!p || !item) return 0.08; // programação local / preenchimento
  const g = GENEROS[p.genero];
  const q = p.qualidade / 100;
  let a = (0.15 + Math.pow(q, 1.3)) * g.afinidade[publico];
  a *= 0.35 + 0.65 * item.frescor;
  a *= g.horasBoas.includes(h) ? 1.15 : 0.85;
  if (publico === 0 && p.classificacao >= 14) a *= 0.1;
  a *= 0.85 + 0.3 * (c.prestigio / 100);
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

/** Problemas de classificação indicativa (vale para quem tem sinal aberto). */
export function violaClassificacao(c: Canal, p: Programa, h: number) {
  if (!temAberta(c)) return false;
  const dia = h >= 6;
  return (p.classificacao >= 14 && dia && h < 20) || (p.classificacao >= 16 && dia && h < 22) || (p.classificacao >= 18 && dia && h < 23);
}

/** Calcula a audiência do minuto atual, as receitas e os efeitos das exibições. */
export function calcularMinuto(e: Estado) {
  const m = e.minuto;
  const h = e.hora;
  const d = diaSemana(e);
  const tv = TV_LIGADA[h] * (e.evento?.tv || 1);
  const mix = mixPublico(h);
  const f = fator(e);

  const posicoes = e.canais.map((c) => (c.noAr ? itemNoMinuto(e, c, d, m) : null));
  const bases = e.canais.map((c, i) => {
    const pos = posicoes[i];
    if (!c.noAr) return null;
    const sat = 1 - Math.max(0, minutosComerciaisNaHora(c, d, m) - LIMITE_COMERCIAL) * 0.03;
    if (pos?.it.tipo === 'prog' && pos.p && pos.item) return { p: pos.p, item: pos.item, mult: sat };
    if (pos?.it.tipo === 'intervalo') {
      const antes = programaAntes(e, c, d, pos.idx);
      return antes ? { p: antes.p, item: antes.item, mult: 0.7 * sat } : { p: null, item: null, mult: 0.7 };
    }
    return { p: null, item: null, mult: 1 };
  });

  const aud = e.canais.map(() => 0);
  for (let pub = 0; pub < 4; pub++) {
    const espectadores = e.pop * tv * mix[pub];
    const atr = e.canais.map((c, i) => {
      const b = bases[i];
      if (!b) return 0;
      return Math.pow(atratividade(e, c, b.p, b.item, h, pub) * b.mult, 2);
    });
    const soma = atr.reduce((a, b) => a + b, 0) + OUTROS * OUTROS;
    e.canais.forEach((c, i) => { aud[i] += espectadores * (atr[i] / soma) * alcance(e, c); });
  }

  const agora: Record<string, number> = {};
  e.canais.forEach((c, i) => {
    if (!c.noAr) return;
    const pontos = (aud[i] / e.pop) * 100;
    agora[c.id] = Math.round(pontos * 10) / 10;
    c.somaPontos += pontos;
    c.horasMedidas++; // minutos medidos
    e.acumHora.soma[c.id] = (e.acumHora.soma[c.id] || 0) + pontos;

    const pos = posicoes[i];
    if (pos?.it.tipo === 'intervalo') {
      const receita = aud[i] * PRECO_MILHAO * FAIXAS[faixaDaHora(h)].preco / 10 * (c.tipo === 'cabo' ? 0.6 : 1);
      lancar(c, 'comerciais', Math.round(receita));
      if (m === pos.ini && c.jogador) cumprirContratos(e, c, pontos, h);
    }
    if (pos?.it.tipo === 'prog' && pos.p && pos.item && m === pos.ini) exibir(e, c, pos.p, pos.item, h, f);
    if (pos?.it.tipo === 'prog' && pos.p?.producaoId) registrarAudienciaProducao(e, pos.p.producaoId, pontos);
  });
  e.audAgora = agora;
  e.acumHora.n++;

  if (m % 60 === 59) {
    const media: Record<string, number> = {};
    Object.entries(e.acumHora.soma).forEach(([id, s]) => { media[id] = Math.round((s / Math.max(1, e.acumHora.n)) * 10) / 10; });
    e.audHoje[h] = media;
    e.acumHora = { soma: {}, n: 0 };
  }
  if (m % 60 === 30 && Math.random() < 0.35) postRobo(e, d, m, agora);
  if (m % 60 === 15) rodadaDeOfertas(e);
}

function exibir(e: Estado, c: Canal, p: Programa, item: ItemAcervo, h: number, f: number) {
  item.exibidos++;
  if (p.formato === 'casa') {
    lancar(c, 'producao', -Math.round(p.preco * (c.tipo === 'cabo' ? 0.4 : 1)));
    item.frescor = Math.max(0.3, item.frescor - 0.02);
  }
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
        noticiar(e, p.formato === 'serie'
          ? `Último episódio de "${p.titulo}" foi ao ar. A série saiu da grade e os horários seguintes foram adiantados.`
          : `Licença de "${p.titulo}" acabou. O filme saiu do acervo e da grade.`, 'info');
      }
    }
  }
}

function removerDoAcervo(c: Canal, programaId: string) {
  c.acervo = c.acervo.filter((i) => i.programaId !== programaId);
  c.grade = c.grade.map((dia) => dia.filter((it) => it.p !== programaId));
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

// ---------- relógio em tempo real ----------
/** Avança a simulação até o horário real da região. Devolve true se algo mudou. */
export function sincronizar(e: Estado, quando = new Date()): boolean {
  if (e.falido) return false;
  const agora = agoraNaRegiao(e.regiao, quando);
  let falta = (agora.dia - e.dia) * DIA_MIN + (agora.minuto - e.minuto);
  if (falta <= 0) return false;
  if (falta > MAX_ATRASO) {
    // muito tempo fora: pula direto para os últimos 3 dias
    const pular = falta - MAX_ATRASO;
    const alvo = e.dia * DIA_MIN + e.minuto + pular;
    const novoDiaAbs = Math.floor(alvo / DIA_MIN);
    while (e.dia < novoDiaAbs) novoDia(e);
    e.minuto = alvo % DIA_MIN;
    e.hora = Math.floor(e.minuto / 60);
    noticiar(e, `Você ficou ${Math.round(pular / DIA_MIN)} dia(s) fora. A emissora seguiu no ar no automático.`, 'info');
    falta = MAX_ATRASO;
  }
  for (let i = 0; i < falta && !e.falido; i++) avancarMinuto(e);
  return true;
}

function avancarMinuto(e: Estado) {
  e.minuto++;
  if (e.minuto >= DIA_MIN) {
    e.minuto = 0;
    novoDia(e);
  }
  e.hora = Math.floor(e.minuto / 60);
  calcularMinuto(e);
  const eu = jogadorDe(e);
  if (eu.caixa < LIMITE_FALENCIA * fator(e)) {
    e.falido = true;
    noticiar(e, 'Sua emissora faliu. O caixa ficou negativo demais.', 'ruim');
  }
}

function novoDia(e: Estado) {
  e.audOntem = e.audHoje;
  e.audHoje = Array.from({ length: 24 }, () => null);
  e.acumHora = { soma: {}, n: 0 };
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

  diaDaProdutora(e);
  if (diaSemana(e) === 0) fecharSemana(e);
  else if (Math.random() < 0.4) renovarOfertas(e, 2);
}

function fecharSemana(e: Estado) {
  const semana = semanaDe(e) - 1;
  const f = fator(e);
  const ordem = e.canais.filter((c) => c.noAr).map((c) => ({ c, media: c.horasMedidas ? c.somaPontos / c.horasMedidas : 0 })).sort((a, b) => b.media - a.media);
  const resumo: Record<string, { pontos: number; caixa: number; resultado: number; prestigio: number }> = {};

  ordem.forEach(({ c, media }, pos) => {
    if (temAberta(c)) lancar(c, 'custosFixos', -mil((FIXO_ABERTA + c.cobertura * 600_000) * f));
    if (temCabo(c)) {
      lancar(c, 'custosFixos', -mil(FIXO_CABO * f * (c.tipo === 'dupla' ? 0.5 : 1)));
      lancar(c, 'assinaturas', Math.round(c.assinantes * ASSINATURA * (c.tipo === 'dupla' ? 0.5 : 1.3)));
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
    const novos = entre(4, 7);
    for (let i = 0; i < novos; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 25, qMax: 92 }));
    if (c.acervo.length > 34) c.acervo.splice(0, c.acervo.length - 34);
    montarGradeAuto(e, c, false);
  });

  semanaDaProdutora(e);
  renovarMercado(e, false);
  renovarOfertas(e);
}

function qualidadeGrade(e: Estado, c: Canal) {
  const ids = new Set<string>();
  c.grade.forEach((dia) => dia.forEach((it) => it.p && ids.add(it.p)));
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
  const quantidade = 28 - manter.length;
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
    const base = { madrugada: 0.5, manha: 1.2, tarde: 1.6, nobre: 3.2, noite: 1.8 }[faixa];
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

// ---------- rede social do single player (robôs) ----------
const FAS = ['ana_noveleira', 'carlos.tv', 'zeca_controle', 'bia_maratona', 'tio_do_sofa', 'lu_series', 'pedro_zap', 'dona_cida', 'gui_gamer', 'mari_critica'];
const AVATARES = ['👩', '🧔', '👴', '👧', '👨‍🦱', '👩‍🦰', '🧑', '👵', '🧒', '👩‍💼'];

function postar(e: Estado, p: Omit<Post, 'id' | 'dia' | 'hora'>) {
  if (!e.social) e.social = [];
  e.social.unshift({ ...p, id: novoId(e, 's'), dia: e.dia, hora: e.hora });
  if (e.social.length > 60) e.social.length = 60;
}

function postRobo(e: Estado, d: number, m: number, aud: Record<string, number>) {
  const noAr = e.canais.filter((c) => c.noAr);
  if (!noAr.length) return;
  const lider = [...noAr].sort((a, b) => (aud[b.id] || 0) - (aud[a.id] || 0))[0];
  const alvo = Math.random() < 0.5 ? lider : sortear(noAr);
  const pos = itemNoMinuto(e, alvo, d, m);
  const p = pos?.p;
  const i = entre(0, FAS.length - 1);
  if (!alvo.jogador && Math.random() < 0.3) {
    postar(e, { autor: alvo.nome, avatar: '📺', curtidas: entre(5, 400), texto: p ? `Agora na ${alvo.nome}: ${p.titulo}! ${GENEROS[p.genero].emoji} Não perca!` : `Fique ligado na ${alvo.nome}, a emissora que mais cresce!` });
    return;
  }
  if (!p) return;
  const bom = p.qualidade >= 60;
  const frases = bom
    ? [`Que programa bom é "${p.titulo}" na ${alvo.nome}! 👏`, `Ninguém tira "${p.titulo}" de mim 😍`, `${alvo.nome} acertou demais com "${p.titulo}"`, `Melhor coisa da TV agora: "${p.titulo}"`]
    : [`Sério que a ${alvo.nome} tá passando "${p.titulo}" de novo? 😴`, `"${p.titulo}" é fraquinho...`, `Trocando de canal, "${p.titulo}" não dá 🙄`];
  postar(e, { autor: FAS[i], avatar: AVATARES[i], curtidas: entre(0, 120), texto: sortear(frases) });
}

export function publicarNoSocial(e: Estado, texto: string, autor: string) {
  const limpo = texto.trim().slice(0, 500);
  if (!limpo) return 'Escreva algo.';
  const eu = jogadorDe(e);
  postar(e, { autor, avatar: '⭐', texto: limpo, curtidas: entre(0, 5 + Math.round(eu.prestigio)), eu: true });
  return null;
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
