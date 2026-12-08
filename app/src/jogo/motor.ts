// Motor de simulação do TVerso — v3: tempo real e grade em minutos.
// O jogo segue o relógio do mundo real no fuso da região. Cada programa tem a sua
// duração real e os intervalos comerciais ocupam minutos da grade.
// Todas as funções recebem uma cópia do estado e a alteram diretamente.
import {
  ANUNCIANTES, PRODUTORAS_NPC, CARREGAMENTO_CABO, EVENTOS, FAIXAS, GENEROS, NUMEROS_CANAL, POP, PRECO_MILHAO, REGIOES, RIVAIS,
  TRANSMISSORES, TV_LIGADA, PUBLICOS_CANAL, TONS, TECH_FATOR, techDe, bonusConcessao, entre, faixaDaHora, gerarPrograma, limitar, mixPublico, precoConcessao, sortear, dinheiro,
} from './dados';
import { agoraNaRegiao, dataTexto, diaDaSemana, hhmm, segundaDe } from './tempo';
import { diaDaProdutora, registrarAudienciaProducao, rodadaDeOfertas, semanaDaProdutora } from './produtoraSingle';
import type { Canal, Categoria, Contrato, Estado, FaixaId, GeneroId, Intervalo, ItemAcervo, ItemGrade, Noticia, Post, Programa, PublicoCanal, Slot, TipoEmissora, TomConteudo } from './tipos';
import { porId } from './talentos';
import { TEC, efeito, lab, pontosPorHora, SALARIO_PESQUISADOR, MAX_PESQUISADORES, custoNivelLab } from './pesquisa';
import { EQUIPES, interesseDe, novoPlantao, type TipoEquipe } from './plantao';
import { fatorRede, garantirRedes, passoPesquisaRede, passoRedes, redePorId, semanaRedes, trocarOperadora } from './redes';
import { contratoProducao, diaDosContratos, registrarExibicaoContrato, semanaDosContratos } from './contratos';
import { avaliarPauta, ehDesenho, tipoDePauta, type ResultadoPauta } from './pauta';
import { aplicarPremios, cerimonia, mesDoDia, nomeDoMes, registrarMes } from './premios';
import { ANUNCIO, TELEVENDAS, atencaoMedia, melhoresAnuncios, minutosDe, preencherAnuncios, segundosDe } from './anuncios';

export const VERSAO = 4;
const OUTROS = 0.35; // concorrência de "outras coisas" (streaming, TV desligada…)
const FIXO_ABERTA = 450_000;
const FIXO_CABO = 350_000;
const CUSTO_SINAL = 1_200_000;
const LIMITE_FALENCIA = -2_000_000;
const ASSINATURA = 600_000; // receita semanal por milhão de assinantes
const MAX_ATRASO = 3 * 1440; // ao voltar ao jogo, simula no máximo 3 dias
const LIMITE_COMERCIAL = 12; // minutos de intervalo por hora sem irritar o público
export const MIN_GRADE = 7 * 12 * 60; // minutos programados na semana para entrar no ar (12h/dia)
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

export function lancar(c: Canal, cat: Categoria, valor: number) {
  c.caixa += valor;
  c.fin[cat] = (c.fin[cat] || 0) + valor;
}

/** Fração do público da região que a emissora alcança. */
export function alcance(e: Estado, c: Canal) {
  if (!c.noAr) return 0;
  const cabo = (c.assinantes / e.pop) * (c.operadora ? fatorRede(e, c) : 1);
  if (c.tipo === 'aberta') return c.cobertura;
  if (c.tipo === 'cabo') return cabo;
  return Math.min(1, c.cobertura + cabo * 0.5);
}

// ---------- grade por hora ----------
// Cada dia tem 24 espaços (um por hora). Um espaço tem um programa — que começa na hora cheia e pode ter
// intervalos que o interrompem e depois ele volta de onde parou — ou uma hora de anúncios em blocos.
// A linha do tempo (minuto a minuto) é calculada a partir disso.

export interface Trecho {
  ini: number;
  fim: number;
  tipo: 'prog' | 'intervalo' | 'local';
  hora: number; // espaço da grade de onde veio
  p?: string; // programa (no intervalo de um programa: o programa interrompido)
  parte?: number; // minuto do conteúdo do programa em que este trecho começa
  anuncios?: string[];
  epi?: number; // qual episódio da sessão (0 = primeiro)
  ep?: number; // número do episódio, quando o jogador escolheu
}

type SlotPrograma = Extract<Slot, { tipo: 'programa' }>;
/** Minutos de conteúdo de um espaço de programa (episódios seguidos somam). */
export function conteudoSlot(e: Estado, slot: SlotPrograma) {
  return (e.programas[slot.p]?.duracao || 0) * Math.max(1, slot.eps || 1);
}

/** Sugestão de episódios seguidos: episódios curtos viram sessão dupla/tripla para completar a hora com intervalos. */
export function sessaoSugerida(p: Programa) {
  if (p.formato !== 'serie' || p.duracao > 30) return 1;
  return limitar(Math.floor(52 / p.duracao), 1, 4);
}

/** Duração total de um espaço de programa (conteúdo + intervalos), em minutos. */
export function duracaoSlot(e: Estado, slot: Slot) {
  if (slot.tipo === 'anuncios') return minutosDe(slot.anuncios);
  return conteudoSlot(e, slot) + slot.intervalos.reduce((t, i) => t + minutosDe(i.anuncios), 0);
}

/** Quantas horas um espaço ocupa. */
export const horasDoSlot = (e: Estado, slot: Slot) => Math.max(1, Math.ceil(duracaoSlot(e, slot) / 60));

const cacheLinha = new WeakMap<object, Trecho[]>();
/** Linha do tempo do dia: trechos contínuos de 00:00 a 24:00. */
export function linhaDoDia(e: Estado, c: Canal, dia: number): Trecho[] {
  const chave = c.grade[dia];
  const guardada = cacheLinha.get(chave);
  if (guardada) return guardada;
  const linha = calcularLinha(e, c, dia);
  cacheLinha.set(chave, linha);
  return linha;
}

/** Esquece a linha do tempo guardada (depois de mudar a grade no lugar). */
export function invalidarLinha(c: Canal) {
  c.grade.forEach((dia) => cacheLinha.delete(dia));
}

function calcularLinha(e: Estado, c: Canal, dia: number): Trecho[] {
  const res: Trecho[] = [];
  let t = 0;
  const local = (ate: number, hora: number) => { if (ate > t) { res.push({ ini: t, fim: ate, tipo: 'local', hora }); t = ate; } };
  for (let h = 0; h < 24; h++) {
    const slot = c.grade[dia][h];
    if (!slot) continue;
    local(h * 60, h);
    if (t > h * 60) continue; // ainda ocupado pelo espaço anterior
    if (slot.tipo === 'anuncios') {
      const m = minutosDe(slot.anuncios);
      if (m) { res.push({ ini: t, fim: t + m, tipo: 'intervalo', hora: h, anuncios: slot.anuncios }); t += m; }
      continue;
    }
    const p = e.programas[slot.p];
    if (!p) continue;
    const total = conteudoSlot(e, slot);
    // programa: corta nos limites de cada episódio para saber quando um episódio começa
    const prog = (de: number, ate: number) => {
      while (de < ate) {
        const epi = Math.floor(de / p.duracao);
        const corte = Math.min(ate, (epi + 1) * p.duracao);
        res.push({ ini: t, fim: t + corte - de, tipo: 'prog', hora: h, p: p.id, parte: de, epi, ep: slot.ep ? slot.ep + epi : undefined });
        t += corte - de;
        de = corte;
      }
    };
    const pausas = [...slot.intervalos].filter((i) => i.anuncios.length).sort((x, y) => x.apos - y.apos);
    let feito = 0;
    for (const pausa of pausas) {
      const ate = Math.min(Math.max(pausa.apos, feito), total);
      if (ate > feito) { prog(feito, ate); feito = ate; }
      const m = minutosDe(pausa.anuncios);
      res.push({ ini: t, fim: t + m, tipo: 'intervalo', hora: h, p: p.id, anuncios: pausa.anuncios });
      t += m;
    }
    if (feito < total) prog(feito, total);
  }
  local(DIA_MIN, 23);
  return res.filter((x) => x.ini < DIA_MIN).map((x) => ({ ...x, fim: Math.min(x.fim, DIA_MIN) }));
}

/** O que a emissora está exibindo num minuto do dia. */
export function itemNoMinuto(e: Estado, c: Canal, dia: number, minuto: number, linha?: Trecho[]) {
  const trechos = linha || linhaDoDia(e, c, dia);
  const idx = trechos.findIndex((x) => minuto >= x.ini && minuto < x.fim);
  if (idx < 0) return null;
  const tr = trechos[idx];
  const p = tr.p ? e.programas[tr.p] || null : null;
  const item = tr.p ? c.acervo.find((i) => i.programaId === tr.p) || null : null;
  return { it: { tipo: tr.tipo, dur: tr.fim - tr.ini }, tr, idx, ini: tr.ini, fim: tr.fim, p, item };
}

/** Minutos de anúncio na última hora (para medir a saturação). */
function minutosComerciaisNaHora(linha: Trecho[], minuto: number) {
  let total = 0;
  for (const x of linha) {
    if (x.tipo !== 'intervalo') continue;
    const a = Math.max(x.ini, minuto - 59);
    const b = Math.min(x.fim - 1, minuto);
    if (b >= a) total += b - a + 1;
  }
  return total;
}

/** Horas da semana com algo programado (programa ou anúncios). */
export function horasProgramadas(e: Estado, c: Canal) {
  let total = 0;
  for (let d = 0; d < 7; d++) {
    total += Math.round(linhaDoDia(e, c, d).filter((x) => x.tipo !== 'local').reduce((s, x) => s + x.fim - x.ini, 0) / 60);
  }
  return total;
}
/** @deprecated mantido por compatibilidade: minutos com programação */
export const minutosProgramados = (c: Canal, e?: Estado) => (e ? horasProgramadas(e, c) * 60 : 0);

/** A hora já está ocupada por um programa que começou antes? Devolve a hora de início. */
export function ocupadaPor(e: Estado, c: Canal, dia: number, hora: number): number | null {
  for (let h = hora - 1; h >= 0; h--) {
    const slot = c.grade[dia][h];
    if (!slot) continue;
    return h + horasDoSlot(e, slot) > hora ? h : null;
  }
  return null;
}

function cabe(e: Estado, c: Canal, dia: number, hora: number, slot: Slot) {
  const horas = horasDoSlot(e, slot);
  if (hora + horas > 24) return 'Não cabe antes da meia-noite.';
  if (ocupadaPor(e, c, dia, hora) !== null) return 'Essa hora ainda está ocupada pelo programa anterior.';
  for (let h = hora + 1; h < hora + horas; h++) {
    if (c.grade[dia][h]) return `O programa passa das ${String(h).padStart(2, '0')}:00, que já tem outra coisa. Libere esse horário primeiro.`;
  }
  return null;
}

/** Intervalos automáticos: divide o tempo que sobra até completar a hora em pausas a cada ~15 min. */
export function intervalosAutomaticos(duracao: number, semente = 0): Intervalo[] {
  const horas = Math.max(1, Math.ceil(duracao / 60));
  const livre = horas * 60 - duracao;
  if (livre < 2 || duracao < 15) return [];
  const n = limitar(Math.floor(duracao / 15), 1, 6);
  return Array.from({ length: n }, (_, k) => {
    const minutos = Math.floor(livre / n) + (k < livre % n ? 1 : 0);
    return { apos: Math.round((duracao * (k + 1)) / (n + 1)), anuncios: preencherAnuncios(minutos * 60, semente + k * 5) };
  }).filter((i) => i.anuncios.length);
}

export function colocarPrograma(e: Estado, c: Canal, dia: number, hora: number, programaId: string, comIntervalos = true, eps?: number): string | null {
  invalidarLinha(c);
  const p = e.programas[programaId];
  if (!p) return 'Programa não encontrado.';
  if (c.jogador && e.contratosLic?.some((k) => k.programaId === programaId && k.status === 'ativo' && k.licenciante.jogador && !k.licenciado.jogador && k.direitos.includes('exclusivo'))) {
    return `"${p.titulo}" está licenciado com exclusividade para outra emissora até o fim do contrato.`;
  }
  const n = p.formato === 'serie' ? limitar(eps ?? sessaoSugerida(p), 1, 6) : 1;
  const slot: Slot = { tipo: 'programa', p: p.id, intervalos: comIntervalos ? intervalosAutomaticos(p.duracao * n, hora) : [], ...(n > 1 ? { eps: n } : {}) };
  const anterior = c.grade[dia][hora];
  c.grade[dia][hora] = null;
  const erro = cabe(e, c, dia, hora, slot);
  if (erro) { c.grade[dia][hora] = anterior; return erro; }
  c.grade[dia][hora] = slot;
  return null;
}

/** Escolhe o episódio (ou volta para "próximo") e quantos episódios seguidos passam neste horário. */
export function ajustarEpisodios(e: Estado, c: Canal, dia: number, hora: number, opc: { ep?: number | null; eps?: number }): string | null {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  if (!slot || slot.tipo !== 'programa') return 'Programa não encontrado.';
  const p = e.programas[slot.p];
  if (!p || p.formato !== 'serie') return 'Só séries têm episódios.';
  const antes = structuredClone(slot);
  if (opc.eps !== undefined) {
    const n = limitar(Math.round(opc.eps), 1, 6);
    if (n > 1) slot.eps = n; else delete slot.eps;
    if (slot.intervalos.length) slot.intervalos = intervalosAutomaticos(p.duracao * n, hora);
  }
  if (opc.ep !== undefined) {
    if (opc.ep === null) delete slot.ep;
    else slot.ep = limitar(Math.round(opc.ep), 1, Math.max(1, p.episodios - (slot.eps || 1) + 1));
  }
  if (slot.ep && slot.ep + (slot.eps || 1) - 1 > p.episodios) slot.ep = Math.max(1, p.episodios - (slot.eps || 1) + 1);
  const erro = verificarEspaco(e, c, dia, hora);
  if (erro) { c.grade[dia][hora] = antes; invalidarLinha(c); return erro; }
  return null;
}

export function colocarAnuncios(e: Estado, c: Canal, dia: number, hora: number): string | null {
  invalidarLinha(c);
  if (c.grade[dia][hora]) return 'Essa hora já tem programação.';
  if (ocupadaPor(e, c, dia, hora) !== null) return 'Essa hora ainda está ocupada pelo programa anterior.';
  c.grade[dia][hora] = { tipo: 'anuncios', anuncios: [] };
  return null;
}

/** Adiciona um anúncio (bloco) numa hora de anúncios ou num intervalo de programa. */
export function adicionarAnuncio(e: Estado, c: Canal, dia: number, hora: number, anuncioId: string, intervalo?: number): string | null {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  const a = ANUNCIO[anuncioId];
  if (!slot || !a) return 'Espaço não encontrado.';
  if (slot.tipo === 'anuncios') {
    if (segundosDe(slot.anuncios) + a.segundos > 3600) return 'A hora de anúncios já está completa (60 min).';
    slot.anuncios.push(anuncioId);
  } else {
    const pausa = slot.intervalos[intervalo ?? -1];
    if (!pausa) return 'Intervalo não encontrado.';
    if (a.tipo === 'televenda') return 'Televendas só cabem numa hora de anúncios.';
    pausa.anuncios.push(anuncioId);
  }
  const erro = verificarEspaco(e, c, dia, hora);
  if (erro) { (slot.tipo === 'anuncios' ? slot.anuncios : slot.intervalos[intervalo!].anuncios).pop(); return erro; }
  return null;
}

function verificarEspaco(e: Estado, c: Canal, dia: number, hora: number) {
  const slot = c.grade[dia][hora];
  if (!slot) return null;
  c.grade[dia][hora] = null;
  const erro = cabe(e, c, dia, hora, slot);
  c.grade[dia][hora] = slot;
  return erro;
}

export function removerAnuncio(c: Canal, dia: number, hora: number, posicao: number, intervalo?: number) {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  if (!slot) return;
  if (slot.tipo === 'anuncios') slot.anuncios.splice(posicao, 1);
  else slot.intervalos[intervalo ?? -1]?.anuncios.splice(posicao, 1);
}

export function adicionarIntervalo(e: Estado, c: Canal, dia: number, hora: number, apos: number): string | null {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  if (!slot || slot.tipo !== 'programa') return 'Programa não encontrado.';
  const total = conteudoSlot(e, slot);
  slot.intervalos.push({ apos: limitar(Math.round(apos), 1, Math.max(1, total - 1)), anuncios: melhoresAnuncios(2, hora + slot.intervalos.length) });
  slot.intervalos.sort((a, b) => a.apos - b.apos);
  const erro = verificarEspaco(e, c, dia, hora);
  if (erro) { slot.intervalos.pop(); return erro; }
  return null;
}

export function moverIntervalo(e: Estado, c: Canal, dia: number, hora: number, idx: number, apos: number) {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  if (!slot || slot.tipo !== 'programa' || !slot.intervalos[idx]) return;
  slot.intervalos[idx].apos = limitar(Math.round(apos), 1, Math.max(1, conteudoSlot(e, slot) - 1));
}

export function removerIntervalo(c: Canal, dia: number, hora: number, idx: number) {
  invalidarLinha(c);
  const slot = c.grade[dia][hora];
  if (slot?.tipo === 'programa') slot.intervalos.splice(idx, 1);
}

export function limparHora(c: Canal, dia: number, hora: number) {
  invalidarLinha(c);
  c.grade[dia][hora] = null;
}

export function copiarDia(e: Estado, c: Canal, dia: number) {
  invalidarLinha(c);
  for (let d = 0; d < 7; d++) if (d !== dia) c.grade[d] = structuredClone(c.grade[dia]);
}

export function limparDia(c: Canal, dia: number) {
  invalidarLinha(c);
  c.grade[dia] = Array.from({ length: 24 }, () => null);
}

/** Monta a grade automaticamente: programas do acervo com intervalos; madrugada com televendas (jogador). */
export function montarGradeAuto(e: Estado, c: Canal, completar: boolean, dias = [0, 1, 2, 3, 4, 5, 6]) {
  invalidarLinha(c);
  dias.forEach((d) => {
    if (!completar) c.grade[d] = Array.from({ length: 24 }, () => null);
    const usadosHoje = new Set(c.grade[d].filter((x): x is Extract<Slot, { tipo: 'programa' }> => x?.tipo === 'programa').map((x) => x.p));
    let h = 0;
    while (h < 24) {
      const ocupado = c.grade[d][h];
      if (ocupado) { h += horasDoSlot(e, ocupado); continue; }
      if (ocupadaPor(e, c, d, h) !== null) { h++; continue; }
      const madrugada = h >= 1 && h <= 5;
      let melhor: { id: string; nota: number } | null = null;
      for (const item of c.acervo) {
        const p = e.programas[item.programaId];
        if (!p) continue;
        if (usadosHoje.has(p.id) && p.formato !== 'casa') continue;
        if (p.formato === 'filme' && item.frescor < 0.5) continue;
        if (violaClassificacao(c, p, h)) continue;
        const n = sessaoSugerida(p);
        const slot: Slot = { tipo: 'programa', p: p.id, intervalos: intervalosAutomaticos(p.duracao * n, h), ...(n > 1 ? { eps: n } : {}) };
        if (cabe(e, c, d, h, slot)) continue;
        let nota = encaixe(e, c, p, item, h) + Math.random() * 0.3;
        if (usadosHoje.has(p.id)) nota *= 0.6;
        if (!melhor || nota > melhor.nota) melhor = { id: p.id, nota };
      }
      const escolhido = melhor as { id: string; nota: number } | null;
      if (escolhido && !(madrugada && c.jogador && escolhido.nota < 1.4)) {
        colocarPrograma(e, c, d, h, escolhido.id);
        usadosHoje.add(escolhido.id);
        h += horasDoSlot(e, c.grade[d][h]!);
      } else if (madrugada && c.jogador) {
        c.grade[d][h] = { tipo: 'anuncios', anuncios: [TELEVENDAS[h % TELEVENDAS.length].id] };
        h++;
      } else {
        h++;
      }
    }
  });
}

/** Converte a grade antiga (versão 3, lista contínua de itens) para a grade por hora. */
export function converterGradeV3(e: Estado, c: Canal, antiga: ItemGrade[][]) {
  c.grade = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => null));
  antiga.forEach((itens, d) => {
    let t = 0;
    for (const it of itens) {
      if (it.tipo === 'prog' && it.p && e.programas[it.p]) {
        const hora = Math.floor(t / 60);
        if (hora < 24 && !c.grade[d][hora]) colocarPrograma(e, c, d, hora, it.p);
      }
      t += it.dur;
    }
  });
}

// ---------- criação ----------
function gradeVazia(): (Slot | null)[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => null));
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

export interface ConfigJogo { nome: string; cor: string; tipo: TipoEmissora; regiao: string; logo?: string; publico?: PublicoCanal }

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
  eu.publico = cfg.tipo === 'cabo' ? cfg.publico || 'livre' : 'livre';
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
/** Número de canal: 2 a 69 e sem dono na região. */
export function situacaoCanal(e: Estado, numero: number): string | null {
  if (!Number.isInteger(numero) || numero < 2 || numero > 69) return 'Número inválido: use de 2 a 69.';
  const dono = e.canais.find((c) => c.concessao && c.numero === numero && !c.jogador);
  return dono ? `O canal ${numero} já é da ${dono.nome}.` : null;
}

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
  const hs = horasProgramadas(e, eu);
  lista.push({ id: 'grade', nome: 'Grade mínima', ok: hs * 60 >= MIN_GRADE, detalhe: `${hs}h de ${MIN_GRADE / 60}h programadas na semana` });
  return lista;
}

/** Muda o público-alvo (só canal a cabo). Depois da primeira escolha, trocar custa prestígio. */
export function definirPublico(e: Estado, publico: PublicoCanal): string | null {
  const eu = jogadorDe(e);
  if (eu.tipo !== 'cabo') return 'Só canais fechados (a cabo) escolhem público. TV aberta é sempre livre.';
  if (eu.publico === publico) return null;
  const primeira = !eu.publico || eu.publico === 'livre';
  if (!primeira) eu.prestigio = Math.max(0, eu.prestigio - 5);
  eu.publico = publico;
  noticiar(e, `${eu.nome} agora é um canal ${PUBLICOS_CANAL[publico].nome.toLowerCase()}.${primeira ? '' : ' Mudar de público custou 5 de prestígio.'}`, 'info');
  return null;
}

export function comprarConcessao(e: Estado, numero: number): string | null {
  const eu = jogadorDe(e);
  if (!temAberta(eu)) return 'Só emissoras de TV aberta precisam de concessão.';
  if (eu.concessao) return 'Você já tem uma concessão.';
  const ocupado = situacaoCanal(e, numero);
  if (ocupado) return ocupado;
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

function hash(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Multissinal: o mesmo canal na TV aberta e na TV a cabo, sem mudar o conteúdo. */
export const temMultisinal = (e: Estado) => !!e.pesquisa?.feitas.includes('sin_multisinal');

/** Chance de uma operadora aceitar o canal no pacote (prestígio, audiência e exigência da operadora). */
export function chanceOperadora(e: Estado, redeId: string) {
  const eu = jogadorDe(e);
  const r = redePorId(e, redeId);
  if (!r) return 0;
  if (r.jogador) return 1;
  const media = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 0;
  const sinal = ['sin_digital', 'sin_hd', 'sin_satelite', 'sin_app'].filter((x) => e.pesquisa?.feitas.includes(x)).length;
  return limitar(0.15 + (eu.prestigio / 100) * 0.4 + Math.min(0.25, media / 20) + sinal * 0.05 - (r.avaliacao - 3.5) * 0.1, 0.05, 0.95);
}

/** TV aberta (com Multissinal) propõe entrar no pacote de uma operadora de cabo. */
export function proporEntradaCabo(e: Estado, redeId: string): string | null {
  const eu = jogadorDe(e);
  const r = redePorId(e, redeId);
  if (!r || r.tipo !== 'cabo') return 'Operadora não encontrada.';
  if (eu.contratoCabo) return 'Seu canal já está numa operadora.';
  if (eu.tipo === 'aberta' && !temMultisinal(e)) return 'Pesquise "Multissinal" no Laboratório para transmitir também no cabo.';
  if ((e.recusasCabo?.[redeId] || 0) > e.dia) return `A ${r.nome} já recusou hoje. Tente amanhã.`;
  const preco = precoCarregamento(e);
  if (eu.caixa < preco) return `Caixa insuficiente: o carregamento custa ${dinheiro(preco)}.`;
  const sorte = (hash(`${redeId}:${eu.id}:${e.dia}`) % 1000) / 1000;
  if (sorte > chanceOperadora(e, redeId)) {
    e.recusasCabo = { ...(e.recusasCabo || {}), [redeId]: e.dia + 1 };
    return `❌ A ${r.nome} recusou por enquanto: ${eu.prestigio < 40 ? 'seu canal ainda tem pouco prestígio' : 'querem ver mais audiência'}. Tente outra operadora ou amanhã.`;
  }
  const antes = eu.tipo;
  if (eu.tipo === 'aberta') eu.tipo = 'dupla';
  const erro = contratarOperadora(e, redeId);
  if (erro) { eu.tipo = antes; return erro; }
  noticiar(e, `🔀 ${eu.nome} agora também está na TV a cabo, no pacote da ${r.nome}${antes === 'aberta' ? ', sem mudar a programação' : ''}.`, 'bom');
  return null;
}

/** TV a cabo (com Multissinal) abre sinal aberto: depois compra concessão e transmissor. */
export const precoAbrirSinal = (e: Estado) => mil(2_000_000 * fator(e));
export function abrirSinalAberto(e: Estado): string | null {
  const eu = jogadorDe(e);
  if (eu.tipo !== 'cabo') return 'Seu canal já tem sinal aberto.';
  if (!temMultisinal(e)) return 'Pesquise "Multissinal" no Laboratório primeiro.';
  const preco = precoAbrirSinal(e);
  if (eu.caixa < preco) return `Caixa insuficiente: ${dinheiro(preco)}.`;
  lancar(eu, 'investimentos', -preco);
  eu.tipo = 'dupla';
  noticiar(e, `🔀 ${eu.nome} vai abrir sinal: agora compre a concessão de um canal e o transmissor.`, 'bom');
  return null;
}

export function contratarOperadora(e: Estado, redeId?: string): string | null {
  const eu = jogadorDe(e);
  if (!temCabo(eu)) return 'Só emissoras a cabo precisam de operadora.';
  if (eu.contratoCabo) return 'Contrato já assinado.';
  const preco = precoCarregamento(e);
  if (eu.caixa < preco) return 'Caixa insuficiente.';
  lancar(eu, 'investimentos', -preco);
  eu.contratoCabo = true;
  const redes = garantirRedes(e).filter((r) => r.tipo === 'cabo');
  trocarOperadora(e, eu, (redes.find((r) => r.id === redeId) || redes.find((r) => !r.jogador) || redes[0]).id);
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
  const q = Math.min(100, p.qualidade + (g.formato === 'casa' ? efeito(e, c, 'qualidadeCasa') : 0)) / 100;
  let a = (0.15 + Math.pow(q, 1.3)) * g.afinidade[publico];
  if (c.jogador && e.pesquisa?.feitas.length) {
    a *= 1 + efeito(e, c, 'audiencia');
    if (p.genero === 'esporte' || p.genero === 'documentario') a *= 1 + efeito(e, c, 'esporte');
  }
  a *= 0.35 + 0.65 * item.frescor;
  a *= g.horasBoas.includes(h) ? 1.15 : 0.85;
  if (publico === 0 && p.classificacao >= 14) a *= 0.1;
  a *= 0.85 + 0.3 * (c.prestigio / 100);
  if (e.evento?.genero === p.genero) a *= e.evento.bonus || 1;
  if (p.formato === 'serie' && item.exibidos > 0) a *= 1.05; // público fiel
  if (item.estreia && item.exibidos === 0) a *= 1.35; // estreia exclusiva (pré-estreia encomendada)
  if (item.exclusivo) a *= 1.05;
  // tecnologia da produção (SD envelhece; 4K/8K impressionam), exceto num canal nostálgico
  if (!(c.publico === 'nostalgico' && c.tipo === 'cabo')) a *= TECH_FATOR[techDe(p)];
  const ch = e.chamadas?.dia === e.dia && c.jogador ? e.chamadas.n[p.id] || 0 : 0;
  if (ch) a *= 1 + Math.min(0.15, ch * 0.03); // chamadas exibidas hoje
  if (g.formato === 'casa') {
    // quem exibe escolhe o apresentador e o tipo de conteúdo (vale também para formatos licenciados)
    if (item.tom) a *= TONS[item.tom].publico[publico];
    const ap = item.apresentador ? porId(item.apresentador) : null;
    if (ap) a *= 0.92 + (ap.fama / 100) * 0.2 + (ap.talento / 100) * 0.08;
  }
  if (p.premios) a *= 1 + Math.min(0.12, p.premios * 0.04); // premiado no Tapete Vermelho
  if (c.publico && c.publico !== 'livre' && c.tipo === 'cabo') {
    // canal segmentado: o seu público vira fã; os outros quase não aparecem
    const alvo = PUBLICOS_CANAL[c.publico].idx;
    a *= alvo === publico ? 1.45 + efeito(e, c, 'nicho') : 0.55;
    if (c.publico === 'nostalgico' && p.ano <= 2000) a *= 1.3;
    if (c.publico === 'infantil' && p.classificacao >= 12) a *= 0.3;
    if (c.publico === 'adulto' && p.classificacao >= 16) a *= 1.15;
  }
  if (g.formato === 'casa' && c.contratados?.length) {
    // apresentadores do elenco fixo dão cara aos programas da casa
    const apres = c.contratados.filter((k) => k.talento.startsWith('apresentador-')).length;
    a *= 1 + Math.min(2, apres) * 0.06;
  }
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

  const linhas = e.canais.map((c) => (c.noAr ? linhaDoDia(e, c, d) : []));
  const posicoes = e.canais.map((c, i) => (c.noAr ? itemNoMinuto(e, c, d, m, linhas[i]) : null));
  const bases = e.canais.map((c, i) => {
    const pos = posicoes[i];
    if (!c.noAr) return null;
    const sat = 1 - Math.max(0, minutosComerciaisNaHora(linhas[i], m) - LIMITE_COMERCIAL) * 0.03;
    if (pos?.item?.aguardando && pos.item.aguardando > e.dia) return { p: null, item: null, mult: 1 }; // filme ainda não chegou
    const pauta = pos?.p ? pautaDoTrecho(e, c, d, pos.tr.hora) : null;
    const plantao = c.jogador && (e.redacao?.noArAte || 0) > agoraAbs(e) ? 1.4 + efeito(e, c, 'plantao') : 1;
    if (plantao > 1) return { p: pos?.p || null, item: pos?.item || null, mult: plantao, plantao: true };
    if (pos?.it.tipo === 'prog' && pos.p && pos.item) return { p: pos.p, item: pos.item, mult: sat * (pauta?.fator ?? 1) };
    if (pos?.it.tipo === 'intervalo') {
      const aten = atencaoMedia(pos.tr.anuncios || []);
      // no intervalo de um programa, parte do público espera ele voltar; numa hora só de anúncios, quase ninguém fica
      return pos.p && pos.item ? { p: pos.p, item: pos.item, mult: 0.72 * aten * sat } : { p: null, item: null, mult: 0.5 * aten };
    }
    return { p: null, item: null, mult: 1 };
  });

  const aud = e.canais.map(() => 0);
  for (let pub = 0; pub < 4; pub++) {
    const espectadores = e.pop * tv * mix[pub];
    const atr = e.canais.map((c, i) => {
      const b = bases[i];
      if (!b) return 0;
      const base = 'plantao' in b && b.plantao ? Math.max(0.5, atratividade(e, c, b.p, b.item, h, pub)) : atratividade(e, c, b.p, b.item, h, pub);
      return Math.pow(base * b.mult, 2);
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
    // anúncios: cada um paga quando entra no ar (no início do intervalo)
    if (pos?.it.tipo === 'intervalo' && m === pos.ini) {
      for (const id of pos.tr.anuncios || []) {
        const an = ANUNCIO[id];
        if (!an) continue;
        if (an.programa) {
          // chamada do próprio programa: sem receita, mas o público fica sabendo
          if (!e.chamadas || e.chamadas.dia !== e.dia) e.chamadas = { dia: e.dia, n: {} };
          e.chamadas.n[an.programa] = (e.chamadas.n[an.programa] || 0) + (pontos > 0 ? 1 : 0);
          continue;
        }
        if (c.jogador && cumprirContratos(e, c, an.anunciante, pontos, h)) continue;
        const receita = an.tipo === 'televenda'
          ? an.fixo * f
          : aud[i] * PRECO_MILHAO * FAIXAS[faixaDaHora(h)].preco * (an.segundos / 60) / 10 * an.valor * (c.tipo === 'cabo' ? 0.6 : 1) * (1 + efeito(e, c, 'comerciais'));
        lancar(c, 'comerciais', Math.round(receita));
      }
    }
    if (pos?.it.tipo === 'prog' && pos.p && pos.item && m === pos.ini && (pos.tr.parte || 0) % pos.p.duracao === 0) {
      exibir(e, c, pos.p, pos.item, h, f, pos.tr.ep);
      const slot = c.grade[d][pos.tr.hora];
      if (slot?.tipo === 'programa' && slot.pauta && !c.remoto) {
        const r = pautaDoTrecho(e, c, d, pos.tr.hora);
        if (r?.custo) lancar(c, 'producao', -r.custo); // cachê do convidado
        if (pos.p.genero === 'bloco_infantil') exibirDesenhos(e, c, slot.pauta.itens);
      }
    }
    registrarMes(e, c, pos?.it.tipo === 'prog' && pos.p ? pos.p.id : null, pontos);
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
  if (m % 60 === 5) novidadesDoMercado(e);
  if (m % 60 === 0) passoPesquisa(e);
  if (m % 60 === 30) {
    passoRedes(e, noticiar);
    passoPesquisaRede(e, noticiar);
    const eu = e.canais.find((c) => c.jogador);
    if (eu && temCabo(eu) && eu.contratoCabo && !redePorId(e, eu.operadora)) trocarOperadora(e, eu, garantirRedes(e).find((r) => r.tipo === 'cabo' && !r.jogador)!.id);
  }
  passoPlantao(e);
}

function exibir(e: Estado, c: Canal, p: Programa, item: ItemAcervo, h: number, f: number, ep?: number) {
  if (item.aguardando && item.aguardando > e.dia) return;
  if (item.estreia && item.exibidos === 0 && c.jogador) noticiar(e, `🌟 Estreia exclusiva de "${p.titulo}" agora na ${c.nome}!`, 'bom');
  item.exibidos++;
  pagarRoyalty(e, c, item);
  registrarExibicaoContrato(e, item);
  if (p.formato === 'casa') {
    lancar(c, 'producao', -Math.round(p.preco * (c.tipo === 'cabo' ? 0.4 : 1) * (item.tom ? TONS[item.tom].custo : 1) * (1 - efeito(e, c, 'custoProducao'))));
    if (item.apresentador && !c.contratados?.some((k) => k.talento === item.apresentador)) lancar(c, 'producao', -(item.apresentadorCache ?? porId(item.apresentador)?.cache ?? 0));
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
    // episódio escolhido: reprise de um já exibido cansa mais o público
    if (ep && ep < item.episodio) item.frescor = Math.max(0.2, item.frescor - 0.05);
    else item.frescor = Math.max(0.2, item.frescor - 0.02);
    item.episodio = ep ? Math.max(item.episodio, ep + 1) : item.episodio + 1;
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

export function removerDoAcervo(c: Canal, programaId: string) {
  c.acervo = c.acervo.filter((i) => i.programaId !== programaId);
  c.grade = c.grade.map((dia) => dia.map((slot) => (slot?.tipo === 'programa' && slot.p === programaId ? null : slot)));
}

/** Se o anúncio é de um anunciante com contrato ativo nesta faixa e a audiência bateu o mínimo, conta e paga o contrato. */
function cumprirContratos(e: Estado, c: Canal, anunciante: string, pontos: number, h: number): boolean {
  const faixa = faixaDaHora(h);
  const contrato = c.contratos.find((k) => k.anunciante === anunciante && k.faixa === faixa && pontos >= k.minPontos && k.feitos < k.total);
  if (!contrato) return false;
  contrato.feitos++;
  lancar(c, 'patrocinio', contrato.valor);
  if (contrato.feitos >= contrato.total) {
    c.contratos = c.contratos.filter((k) => k.id !== contrato.id);
    c.prestigio = Math.min(100, c.prestigio + 1);
    noticiar(e, `Contrato com ${contrato.anunciante} cumprido! Total recebido: ${dinheiro(contrato.valor * contrato.total)}.`, 'bom');
  }
  return true;
}

// ---------- pauta (jornal, quadros, bloco infantil) ----------
const cachePauta = new WeakMap<object, { dia: number; r: ResultadoPauta }>();
/** Resultado da pauta do espaço onde está o trecho (guardado por dia). */
export function pautaDoTrecho(e: Estado, c: Canal, dia: number, hora: number): ResultadoPauta | null {
  const slot = c.grade[dia]?.[hora];
  if (!slot || slot.tipo !== 'programa') return null;
  const p = e.programas[slot.p];
  if (!p || !tipoDePauta(p)) return null;
  const g = cachePauta.get(slot);
  if (g && g.dia === e.dia) return g.r;
  const r = avaliarPauta(e, c, slot, p, hora, e.dia);
  cachePauta.set(slot, { dia: e.dia, r });
  return r;
}

/** Royalty de uma exibição: paga a distribuidora ou a emissora dona do programa. */
function pagarRoyalty(e: Estado, c: Canal, item: ItemAcervo) {
  if (!item.royalty) return;
  lancar(c, 'licencas', -item.royalty);
  if (!item.royaltyPara) return;
  const dono = e.canais.find((x) => x.id === item.royaltyPara);
  if (dono) lancar(dono, 'licencas', item.royalty);
  const lic = e.licencas?.find((l) => l.programaId === item.programaId && l.canal === c.id);
  if (lic) { lic.feitas++; lic.recebido += item.royalty; }
}

/** Bloco infantil: cada desenho da pauta conta uma exibição (episódio, licença e royalty). */
function exibirDesenhos(e: Estado, c: Canal, slotIds: string[]) {
  for (const id of slotIds) {
    const p = e.programas[id];
    const item = c.acervo.find((x) => x.programaId === id);
    if (!ehDesenho(p) || !item || item.restantes === 0) continue;
    item.exibidos++;
    registrarExibicaoContrato(e, item);
    if (p.formato === 'serie') item.episodio++;
    item.frescor = Math.max(0.2, item.frescor - (p.formato === 'filme' ? 0.3 : 0.02));
    pagarRoyalty(e, c, item);
    if (item.restantes > 0 && --item.restantes === 0) {
      removerDoAcervo(c, id);
      if (c.jogador) noticiar(e, `A licença de "${p.titulo}" acabou e o desenho saiu do bloco infantil.`, 'info');
    }
  }
}

// ---------- laboratório de pesquisa ----------
export const agoraAbs = (e: Estado) => e.dia * DIA_MIN + e.minuto;

function passoPesquisa(e: Estado) {
  const l = e.pesquisa;
  if (!l?.atual) return;
  const t = TEC[l.atual.id];
  if (!t) { l.atual = undefined; return; }
  l.atual.pontos += pontosPorHora(e);
  if (l.atual.pontos < t.pontos) return;
  l.feitas.push(t.id);
  l.atual = undefined;
  const eu = jogadorDe(e);
  if (t.efeito.cobertura && temAberta(eu) && eu.transmissor) eu.cobertura = Math.min(1, eu.cobertura + t.efeito.cobertura);
  if (t.efeito.assinantes && temCabo(eu) && eu.contratoCabo) eu.assinantes *= 1 + t.efeito.assinantes;
  eu.prestigio = Math.min(100, eu.prestigio + 1);
  noticiar(e, `🔬 Pesquisa concluída: ${t.emoji} ${t.nome}! ${t.desc}`, 'bom');
}

export function pesquisar(e: Estado, id: string): string | null {
  const l = lab(e);
  const t = TEC[id];
  const eu = jogadorDe(e);
  if (!t) return 'Tecnologia não encontrada.';
  if (l.feitas.includes(id)) return 'Já pesquisada.';
  if (l.atual) return `O laboratório já está pesquisando ${TEC[l.atual.id]?.nome}. Espere terminar ou cancele.`;
  if (!t.requer.every((r) => l.feitas.includes(r))) return `Precisa antes: ${t.requer.filter((r) => !l.feitas.includes(r)).map((r) => TEC[r]?.nome).join(', ')}.`;
  const custo = mil(t.custo * fator(e));
  if (eu.caixa < custo) return `Caixa insuficiente: começar custa ${dinheiro(custo)}.`;
  lancar(eu, 'investimentos', -custo);
  l.atual = { id, pontos: 0 };
  noticiar(e, `🔬 O laboratório começou a pesquisar ${t.nome}.`, 'info');
  return null;
}

export function cancelarPesquisa(e: Estado) {
  if (e.pesquisa) e.pesquisa.atual = undefined;
}

export function mudarPesquisadores(e: Estado, delta: number): string | null {
  const l = lab(e);
  const novo = l.pesquisadores + delta;
  if (novo < 0) return 'Nenhum pesquisador para dispensar.';
  if (novo > MAX_PESQUISADORES(l.nivel)) return `O laboratório nível ${l.nivel} comporta ${MAX_PESQUISADORES(l.nivel)} pesquisadores. Amplie o laboratório.`;
  l.pesquisadores = novo;
  return null;
}

export function ampliarLaboratorio(e: Estado): string | null {
  const l = lab(e);
  if (l.nivel >= 5) return 'O laboratório já está no nível máximo.';
  const custo = mil(custoNivelLab(l.nivel) * fator(e));
  const eu = jogadorDe(e);
  if (eu.caixa < custo) return `Caixa insuficiente: a ampliação custa ${dinheiro(custo)}.`;
  lancar(eu, 'investimentos', -custo);
  l.nivel++;
  noticiar(e, `🔬 Laboratório ampliado para o nível ${l.nivel}: cabem ${MAX_PESQUISADORES(l.nivel)} pesquisadores e as pesquisas andam mais rápido.`, 'bom');
  return null;
}

// ---------- plantão (jornalismo) ----------
function redacao(e: Estado) {
  if (!e.redacao) e.redacao = { ativo: null, materias: [], furos: 0 };
  return e.redacao;
}

function passoPlantao(e: Estado) {
  const r = redacao(e);
  const agora = agoraAbs(e);
  const eu = jogadorDe(e);
  if (!r.ativo) {
    // em média, um acontecimento importante a cada ~3 horas (de dia)
    if (e.hora >= 6 && e.hora <= 23 && Math.random() < 0.25 / 60) {
      r.ativo = novoPlantao(`pl${++e.seq}`, agora, e.regiao);
      noticiar(e, `🚨 PLANTÃO: ${r.ativo.titulo}. Mande uma equipe antes da concorrência!`, 'info');
    }
    return;
  }
  const p = r.ativo;
  if (p.equipe && agora >= p.equipe.chega) {
    const exclusiva = p.equipe.chega <= p.rival;
    const eq = EQUIPES[p.equipe.tipo];
    r.materias.unshift({
      id: `x${++e.seq}`, titulo: p.titulo, emoji: p.emoji, editoria: p.editoria, dia: e.dia, exclusiva,
      qualidade: Math.min(100, eq.qualidade + p.gravidade * 3), polemica: Math.random() < 0.18, interesse: interesseDe(p.editoria),
    });
    if (r.materias.length > 30) r.materias.length = 30;
    r.noArAte = agora + 8 + p.gravidade * 4;
    if (exclusiva) { r.furos++; eu.prestigio = Math.min(100, eu.prestigio + p.gravidade); }
    noticiar(e, exclusiva
      ? `📡 FURO! Sua equipe chegou primeiro: "${p.titulo}". Plantão no ar e matéria exclusiva para o telejornal.`
      : `📡 Sua equipe chegou, mas a concorrência já estava lá: "${p.titulo}". A matéria entra no telejornal, sem exclusividade.`, exclusiva ? 'bom' : 'info');
    r.ativo = null;
    return;
  }
  if (!p.equipe && agora >= p.expira) {
    const rivais = e.canais.filter((c) => !c.jogador && c.noAr);
    const rival = rivais.length ? rivais[Math.floor(Math.random() * rivais.length)] : null;
    if (rival && !rival.remoto) rival.prestigio = Math.min(100, rival.prestigio + 1);
    noticiar(e, `${rival ? rival.nome : 'A concorrência'} deu o furo: "${p.titulo}". Sua emissora ficou de fora.`, 'ruim');
    r.ativo = null;
  }
}

export function enviarEquipe(e: Estado, tipo: TipoEquipe): string | null {
  const r = redacao(e);
  const p = r.ativo;
  const eu = jogadorDe(e);
  if (!p) return 'Nenhum plantão agora.';
  if (p.equipe) return 'Sua equipe já está a caminho.';
  const eq = EQUIPES[tipo];
  if (eq.requer && !e.pesquisa?.feitas.includes(eq.requer)) return `Precisa pesquisar ${TEC[eq.requer]?.nome} no laboratório.`;
  const custo = mil(eq.custo * fator(e));
  if (eu.caixa < custo) return 'Caixa insuficiente.';
  lancar(eu, 'producao', -custo);
  const minutos = Math.max(5, Math.round(eq.minutos * (1 - Math.min(0.6, efeito(e, eu, 'jornalismo')))));
  p.equipe = { tipo, chega: agoraAbs(e) + minutos };
  return null;
}

export function ignorarPlantao(e: Estado) {
  const r = redacao(e);
  if (r.ativo) r.ignorado = r.ativo.id;
}

export function fotoDaMateria(e: Estado, id: string, foto: string | null): string | null {
  const m = redacao(e).materias.find((x) => x.id === id);
  if (!m) return 'Matéria não encontrada.';
  if (foto) m.foto = foto; else delete m.foto;
  return null;
}

export function apagarMateria(e: Estado, id: string): string | null {
  const r = redacao(e);
  if (!r.materias.some((m) => m.id === id)) return 'Matéria não encontrada.';
  r.materias = r.materias.filter((m) => m.id !== id);
  return null;
}

/** Matérias polêmicas que ficam no ar podem virar processo. */
function processosDoDia(e: Estado) {
  const r = e.redacao;
  if (!r) return;
  const eu = jogadorDe(e);
  for (const m of r.materias) {
    if (!m.polemica || e.dia - m.dia < 1) continue;
    m.polemica = false;
    if (Math.random() < 0.4) {
      const multa = mil(150_000 * fator(e));
      lancar(eu, 'multas', -multa);
      eu.prestigio = Math.max(0, eu.prestigio - 3);
      noticiar(e, `⚖️ A matéria "${m.titulo}" gerou um processo: multa de ${dinheiro(multa)} e −3 de prestígio. (Dava para ter apagado a matéria.)`, 'ruim');
    }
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
  if (e.mes && e.mes.id !== mesDoDia(e.dia)) tapeteVermelho(e);

  e.canais.forEach((c) => c.acervo.forEach((i) => { i.frescor = Math.min(1, i.frescor + 0.06); }));
  for (const i of jogadorDe(e).acervo) {
    if (i.aguardando === e.dia) noticiar(e, `🎬 "${e.programas[i.programaId]?.titulo}" estreou hoje e já está liberado no seu acervo.`, 'bom');
  }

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

  processosDoDia(e);
  diaDosContratos(e);
  diaDaProdutora(e);
  if (diaSemana(e) === 0) fecharSemana(e);
  else if (Math.random() < 0.4) renovarOfertas(e, 2);
}

/** Virada do mês: cerimônia do Tapete Vermelho com o mês que acabou. */
function tapeteVermelho(e: Estado) {
  const cer = cerimonia(e);
  const mes = e.mes!.id;
  e.mes = { id: mesDoDia(e.dia), prog: {}, can: {} };
  if (!cer) return;
  aplicarPremios(e, cer);
  e.premios = [cer, ...(e.premios || [])].slice(0, 24);
  e.cerimoniaNova = cer.mes;
  const meus = cer.categorias.filter((c) => c.vencedor.doJogador).length;
  noticiar(e, meus
    ? `🏆 Tapete Vermelho de ${nomeDoMes(mes)}: você levou ${meus} troféu(s)! Veja a cerimônia.`
    : `🏆 Aconteceu o Tapete Vermelho de ${nomeDoMes(mes)}. ${cer.categorias.find((c) => c.id === 'emissora')?.vencedor.nome || ''} foi a Emissora do Mês.`, meus ? 'bom' : 'info');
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
    // elenco fixo: salário semanal; estrelas dão prestígio
    for (const k of c.contratados || []) lancar(c, 'producao', -k.salario);
    if (c.jogador && e.pesquisa?.pesquisadores) lancar(c, 'investimentos', -mil(e.pesquisa.pesquisadores * SALARIO_PESQUISADOR * fator(e)));
    if ((c.contratados || []).some((k) => (porId(k.talento)?.fama || 0) >= 70)) c.prestigio = Math.min(100, c.prestigio + 1);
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

  e.canais.filter((c) => !c.jogador && !c.remoto).forEach((c) => {
    c.acervo = c.acervo.filter((i) => i.restantes !== 0);
    const novos = entre(4, 7);
    for (let i = 0; i < novos; i++) adicionarAoAcervo(c, criarPrograma(e, undefined, { qMin: 25, qMax: 92 }));
    if (c.acervo.length > 34) c.acervo.splice(0, c.acervo.length - 34);
    montarGradeAuto(e, c, false);
  });

  semanaDaProdutora(e);
  semanaDosContratos(e);
  semanaRedes(e, noticiar);
  renovarMercado(e, false);
  renovarOfertas(e);
}

function qualidadeGrade(e: Estado, c: Canal) {
  const ids = new Set<string>();
  c.grade.forEach((dia) => dia.forEach((slot) => { if (slot?.tipo === 'programa') ids.add(slot.p); }));
  if (!ids.size) return -2;
  let soma = 0;
  ids.forEach((id) => { soma += e.programas[id]?.qualidade || 0; });
  const media = soma / ids.size;
  return media >= 70 ? 1 : media < 40 ? -1 : 0;
}

// ---------- mercado e contratos ----------
/** Toda hora as produtoras lançam algo novo no mercado (às vezes filmes que ainda vão estrear). */
export function novidadesDoMercado(e: Estado) {
  if (Math.random() > 0.7) return;
  const n = Math.random() < 0.25 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const p = criarPrograma(e, undefined, { qMin: 20, qMax: 95 });
    p.fonte = sortear(PRODUTORAS_NPC);
    if (p.formato === 'filme' && Math.random() < 0.55) {
      p.lancamento = e.dia + entre(2, 12);
      p.ano = new Date(p.lancamento * 86_400_000).getUTCFullYear();
      p.preco = mil(p.preco * 1.4); // lançamento é mais caro
    }
    e.mercado.unshift(p.id);
    if (i === 0 && p.qualidade >= 70) {
      noticiar(e, p.lancamento
        ? `🎬 ${p.fonte} anunciou "${p.titulo}" (${GENEROS[p.genero].nome}), com estreia em ${dataTexto(p.lancamento, false)}. Dá para encomendar a pré-estreia!`
        : `🆕 ${p.fonte} colocou "${p.titulo}" (${GENEROS[p.genero].nome}, nota ${p.qualidade}) no mercado.`, 'info');
    }
  }
  // o mercado guarda no máximo 44 títulos: os mais antigos saem
  if (e.mercado.length > 44) {
    const sai = e.mercado.splice(44);
    const emUso = new Set<string>();
    e.canais.forEach((c) => c.acervo.forEach((x) => emUso.add(x.programaId)));
    sai.forEach((id) => { if (!emUso.has(id)) delete e.programas[id]; });
  }
}

export function renovarMercado(e: Estado, inicial: boolean) {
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
  Object.keys(e.programas).forEach((id) => { if (!emUso.has(id) && !id.startsWith('r:')) delete e.programas[id]; });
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
/** Licença com royalty: entrada de 20% e um valor por exibição (no fim sai 20% mais caro, mas o caixa agradece). */
export const condicoesRoyalty = (p: Programa) => ({ entrada: mil(p.preco * 0.2), royalty: Math.max(1000, mil((p.preco * 1.0) / Math.max(1, p.exibicoes))) });

/** Apresentador de um programa da casa do acervo (null = o da casa, sem cachê extra). */
export function escolherApresentador(e: Estado, programaId: string, talentoId: string | null, cache?: number): string | null {
  const item = jogadorDe(e).acervo.find((i) => i.programaId === programaId);
  if (!item || e.programas[programaId]?.formato !== 'casa') return 'Programa da casa não encontrado.';
  if (!talentoId) { delete item.apresentador; delete item.apresentadorCache; return null; }
  const t = porId(talentoId);
  if (!t) return 'Talento não encontrado.';
  item.apresentador = t.id;
  item.apresentadorCache = cache ?? t.cache;
  return null;
}

export function escolherTom(e: Estado, programaId: string, tom: TomConteudo | null): string | null {
  const item = jogadorDe(e).acervo.find((i) => i.programaId === programaId);
  if (!item || e.programas[programaId]?.formato !== 'casa') return 'Programa da casa não encontrado.';
  if (tom) item.tom = tom; else delete item.tom;
  return null;
}

/** Preço da encomenda de pré-estreia (exclusividade da estreia). */
export const precoPreEstreia = (p: Programa) => mil(p.preco * 1.35);

export function comprar(e: Estado, programaId: string, modo: 'licenca' | 'royalty' | 'preestreia' = 'licenca'): string | null {
  const eu = jogadorDe(e);
  const p = e.programas[programaId];
  if (!p || !e.mercado.includes(programaId)) return 'Programa indisponível.';
  const futuro = !!p.lancamento && p.lancamento > e.dia;
  if (futuro && modo !== 'preestreia') return `"${p.titulo}" só estreia em ${dataTexto(p.lancamento!, false)}. Encomende a pré-estreia.`;
  if (modo === 'preestreia') {
    if (!futuro) return 'Esse filme já foi lançado: compre normalmente.';
    const preco = precoPreEstreia(p);
    if (eu.caixa < preco) return 'Caixa insuficiente.';
    lancar(eu, 'licencas', -preco);
    adicionarAoAcervo(eu, p);
    Object.assign(eu.acervo[eu.acervo.length - 1], { aguardando: p.lancamento, estreia: true });
    e.mercado = e.mercado.filter((id) => id !== programaId);
    noticiar(e, `Pré-estreia de "${p.titulo}" garantida por ${dinheiro(preco)}! Chega em ${dataTexto(p.lancamento!, false)} com exclusividade.`, 'bom');
    return null;
  }
  let royalty = 0;
  if (p.formato !== 'casa') {
    const k = condicoesRoyalty(p);
    const preco = modo === 'royalty' ? k.entrada : p.preco;
    if (eu.caixa < preco) return 'Caixa insuficiente.';
    lancar(eu, 'licencas', -preco);
    if (modo === 'royalty') royalty = k.royalty;
  }
  adicionarAoAcervo(eu, p);
  if (royalty) eu.acervo[eu.acervo.length - 1].royalty = royalty;
  // programa da casa de uma produtora (não jornalismo): vira contrato de produção com validade
  if (p.formato === 'casa' && p.genero !== 'telejornal' && p.genero !== 'policialesco') eu.acervo[eu.acervo.length - 1].contrato = contratoProducao(e, p, eu).id;
  e.mercado = e.mercado.filter((id) => id !== programaId);
  noticiar(e, p.formato === 'casa' ? `Você contratou a produção de "${p.titulo}".` : royalty ? `Você licenciou "${p.titulo}" com royalty de ${dinheiro(royalty)} por exibição.` : `Você comprou "${p.titulo}" por ${dinheiro(p.preco)}.`, 'bom');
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

/** Atualiza saves de versões anteriores sem perder o progresso. Devolve null se não der para aproveitar. */
export function migrar(e: Estado): Estado | null {
  if (e.versao === VERSAO) return e;
  if (e.versao === 3) {
    e.canais.forEach((c) => {
      const antiga = c.grade as unknown as ItemGrade[][];
      if (c.jogador) converterGradeV3(e, c, antiga);
      else montarGradeAuto(e, c, false);
    });
    e.versao = VERSAO;
    noticiar(e, 'Sua grade foi convertida para o novo formato por hora, com intervalos e anúncios reais. Confira na Grade semanal.', 'info');
    return e;
  }
  return null;
}
