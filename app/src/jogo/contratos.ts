// Contratos de licença: toda licença tem folha com partes, valores, direitos, validade e pode ser negociada e renovada.
// Tipos: compra no mercado (distribuidora → emissora), pré-estreia, piloto (produtora → emissora),
// licenciamento de saída (sua emissora → outra emissora) e renovação.
import { GENEROS, PRODUTORAS_NPC, dinheiro, entre, sortear } from './dados';
import { fator, jogadorDe, lancar, montarGradeAuto, noticiar, removerDoAcervo } from './motor';
import { talento, CATEGORIAS } from './talentos';
import type { Canal, Estado, GeneroId, ItemAcervo, Programa } from './tipos';

export type Direito = 'aberta' | 'cabo' | 'reprise' | 'exclusivo' | 'produtos' | 'streaming';
export const DIREITOS: Record<Direito, { nome: string; emoji: string; desc: string; fator: number }> = {
  aberta: { nome: 'Exibição na TV aberta', emoji: '📡', desc: 'Pode passar no sinal aberto.', fator: 1 },
  cabo: { nome: 'Exibição na TV a cabo', emoji: '🛰️', desc: 'Pode passar no canal fechado.', fator: 1 },
  reprise: { nome: 'Reprises', emoji: '🔁', desc: 'Dobra o número de exibições.', fator: 1.25 },
  exclusivo: { nome: 'Exclusividade na região', emoji: '🔒', desc: 'Só você exibe na região (+5% de público).', fator: 1.3 },
  produtos: { nome: 'Venda de produtos', emoji: '🧸', desc: 'Bonecos, roupas e álbuns: renda toda semana (15% vai para o dono).', fator: 1.15 },
  streaming: { nome: 'Streaming / app', emoji: '📱', desc: 'Também no seu app: renda extra toda semana.', fator: 1.2 },
};
export const DURACOES: Record<number, number> = { 30: 0.7, 60: 1, 90: 1.25, 180: 1.7, 365: 2.6 };

export interface Parte { nome: string; cor: string; logo?: string; tipo: 'emissora' | 'produtora' | 'distribuidora'; jogador?: boolean }
export interface Termos { modelo: 'licenca' | 'royalty'; dias: number; direitos: Direito[]; exibicoes: number }
export type Origem = 'mercado' | 'preestreia' | 'piloto' | 'saida' | 'renovacao' | 'producao';

export interface ContratoLicenca {
  id: string;
  origem: Origem;
  programaId: string;
  titulo: string;
  emoji: string;
  licenciante: Parte; // quem cede os direitos
  licenciado: Parte; // quem exibe
  canal: string; // canal que exibe
  modelo: 'licenca' | 'royalty';
  valor: number; // valor fechado (total na licença; base do royalty)
  entrada: number; // pago na assinatura
  royalty: number; // por exibição (0 na licença)
  exibicoes: number;
  direitos: Direito[];
  dias: number;
  inicio: number;
  fim: number;
  status: 'ativo' | 'vencido' | 'encerrado';
  feitas: number;
  royaltiesPagos: number;
  extras: number; // produtos + streaming acumulados (para quem exibe)
  repasse: number; // parte dos extras que foi para o dono
  exibSemana: number;
  renovacoes: number;
  pedidoRenovacao?: number; // a outra emissora quer renovar (licenciamento de saída)
  assinado: number; // dia da assinatura
}

/** Proposta em negociação (fica só na tela até assinar). */
export interface Proposta {
  origem: Origem;
  ref: string; // programa, piloto ou contrato
  canal?: string; // outra emissora (saída)
  titulo: string;
  emoji: string;
  genero: GeneroId;
  qualidade: number;
  licenciante: Parte;
  licenciado: Parte;
  base: number; // valor de referência (60 dias, janela própria, sem extras)
  termos: Termos;
  episodios: number;
  limite: number; // quanto a outra parte aceita (fração do pedido)
  rodada: number;
}

const mil = (v: number) => Math.round(v / 1000) * 1000;
function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const parteJogador = (c: Canal): Parte => ({ nome: c.nome, cor: c.cor, logo: c.logo, tipo: 'emissora', jogador: true });
export const parteCanal = (c: Canal): Parte => ({ nome: c.nome, cor: c.cor, logo: c.logo, tipo: 'emissora' });
const parteDistribuidora = (nome?: string): Parte => {
  const n = nome || 'Distribuidora TVerso';
  return { nome: n, cor: `hsl(${semente(n) % 360} 60% 45%)`, tipo: n.includes('Distribuidora') ? 'distribuidora' : 'produtora' };
};

/** Quanto a outra parte pede pelos termos escolhidos. */
export function pedido(p: Proposta, t: Termos = p.termos) {
  const janelas = (t.direitos.includes('aberta') ? 1 : 0) + (t.direitos.includes('cabo') ? 1 : 0);
  let v = p.base * (DURACOES[t.dias] || 1) * (janelas >= 2 ? 1.15 : 1);
  for (const d of t.direitos) if (d !== 'aberta' && d !== 'cabo') v *= DIREITOS[d].fator;
  return mil(v);
}
/** Exibições pelos termos: reprises dobram. */
export const exibicoesDe = (p: Proposta, t: Termos) => (p.genero && GENEROS[p.genero].formato === 'filme' ? 3 : Math.max(1, p.episodios)) * (t.direitos.includes('reprise') ? 2 : 1);
/** Royalty: entrada de 20% e o resto dividido pelas exibições (no fim sai 20% mais caro). */
export const condicoes = (valor: number, t: Termos) => (t.modelo === 'royalty'
  ? { entrada: mil(valor * 0.2), royalty: Math.max(1000, mil(valor / Math.max(1, t.exibicoes))) }
  : { entrada: valor, royalty: 0 });

/**
 * Direitos que a emissora que recebe o contrato pode marcar: só as janelas que ela tem
 * (aberta/cabo) e o que já pesquisou (app de streaming, loja de licenciados).
 * Retorna o motivo do bloqueio, ou null se pode.
 */
export function bloqueioDireito(c: Canal | undefined, pesquisas: string[], d: Direito): string | null {
  if (!c) return null;
  if (d === 'aberta' && c.tipo === 'cabo') return 'Seu canal é só a cabo. Pesquise Multissinal e abra sinal aberto.';
  if (d === 'cabo' && c.tipo === 'aberta') return 'Seu canal é só aberto. Pesquise Multissinal e entre no pacote de uma operadora.';
  if (!c.jogador) return null;
  if (d === 'streaming' && !pesquisas.includes('sin_app')) return 'Pesquise "App de TV ao vivo" no Laboratório.';
  if (d === 'produtos' && !pesquisas.includes('com_licenciados')) return 'Pesquise "Loja de licenciados" no Laboratório.';
  return null;
}

function janelaPadrao(c: Canal): Direito[] {
  return c.tipo === 'dupla' ? ['aberta', 'cabo'] : c.tipo === 'cabo' ? ['cabo'] : ['aberta'];
}
function limiteDe(ref: string, dia: number, comprando: boolean, qualidade: number) {
  const r = (semente(`${ref}:${dia}`) % 1000) / 1000;
  // quem vende aceita de 75% a 95% do pedido (programa bom = menos desconto); quem compra paga até 105% a 130%
  return comprando ? 0.75 + r * 0.12 + (qualidade / 100) * 0.08 : 1.05 + r * 0.25;
}

// ---------- criar propostas ----------
export function propostaMercado(e: Estado, programaId: string, preestreia = false): Proposta | null {
  const p = e.programas[programaId];
  if (!p || p.formato === 'casa') return null;
  const eu = jogadorDe(e);
  const direitos = [...janelaPadrao(eu), ...(preestreia ? (['exclusivo'] as Direito[]) : [])];
  const prop: Proposta = {
    origem: preestreia ? 'preestreia' : 'mercado', ref: p.id, titulo: p.titulo, emoji: GENEROS[p.genero].emoji, genero: p.genero, qualidade: p.qualidade,
    licenciante: parteDistribuidora(p.fonte), licenciado: parteJogador(eu), base: mil(p.preco * (preestreia ? 1.35 / 1.3 : 1) * (p.formato === 'filme' ? 1 : 1)),
    termos: { modelo: 'licenca', dias: p.formato === 'filme' ? 60 : p.episodios > 40 ? 180 : 90, direitos, exibicoes: 0 },
    episodios: p.formato === 'filme' ? 1 : p.episodios, limite: limiteDe(p.id, e.dia, true, p.qualidade), rodada: 0,
  };
  prop.termos.exibicoes = p.formato === 'filme' ? p.exibicoes : exibicoesDe(prop, prop.termos);
  return prop;
}

export function propostaSaida(e: Estado, programaId: string, canalId: string, taxa: number): Proposta | null {
  const p = e.programas[programaId];
  const c = e.canais.find((x) => x.id === canalId);
  if (!p || !c) return null;
  const prop: Proposta = {
    origem: 'saida', ref: p.id, canal: c.id, titulo: p.titulo, emoji: GENEROS[p.genero].emoji, genero: p.genero, qualidade: p.qualidade,
    licenciante: parteJogador(jogadorDe(e)), licenciado: parteCanal(c), base: taxa,
    termos: { modelo: 'royalty', dias: 90, direitos: janelaPadrao(c), exibicoes: 0 },
    episodios: p.formato === 'casa' ? 20 : p.formato === 'filme' ? 1 : p.episodios, limite: limiteDe(p.id + c.id, e.dia, false, p.qualidade), rodada: 0,
  };
  prop.termos.exibicoes = exibicoesDe(prop, prop.termos);
  return prop;
}

export function propostaPiloto(e: Estado, pilotoId: string): Proposta | null {
  const pl = listarPilotos(e).find((x) => x.id === pilotoId);
  if (!pl) return null;
  const eu = jogadorDe(e);
  const prop: Proposta = {
    origem: 'piloto', ref: pl.id, titulo: pl.titulo, emoji: GENEROS[pl.genero].emoji, genero: pl.genero, qualidade: pl.qualidade,
    licenciante: { nome: pl.produtora, cor: pl.cor, logo: pl.logo, tipo: 'produtora', jogador: pl.proprio }, licenciado: parteJogador(eu),
    base: pl.pedidoEp * Math.max(1, pl.episodios), termos: { modelo: 'licenca', dias: 180, direitos: janelaPadrao(eu), exibicoes: 0 },
    episodios: GENEROS[pl.genero].formato === 'casa' ? 20 : pl.episodios, limite: pl.proprio ? 0 : limiteDe(pl.id, e.dia, true, pl.qualidade), rodada: 0,
  };
  prop.termos.exibicoes = exibicoesDe(prop, prop.termos);
  return prop;
}

export function propostaRenovacao(e: Estado, contratoId: string): Proposta | null {
  const k = e.contratosLic?.find((x) => x.id === contratoId);
  const p = k ? e.programas[k.programaId] : null;
  if (!k || !p || k.status === 'encerrado') return null;
  // o preço da renovação depende de como o programa foi: se rendeu, a outra parte pede mais
  const desempenho = 0.85 + Math.min(0.5, k.feitas / Math.max(1, k.exibicoes) * 0.3) + (p.premios || 0) * 0.05;
  const comprando = !k.licenciante.jogador;
  const prop: Proposta = {
    origem: 'renovacao', ref: k.id, canal: k.canal, titulo: k.titulo, emoji: k.emoji, genero: p.genero, qualidade: p.qualidade,
    licenciante: k.licenciante, licenciado: k.licenciado,
    base: mil((k.pedidoRenovacao || k.valor * desempenho) / (DURACOES[k.dias] || 1) / k.direitos.filter((d) => d !== 'aberta' && d !== 'cabo').reduce((t, d) => t * DIREITOS[d].fator, 1)),
    termos: { modelo: k.modelo, dias: k.dias, direitos: [...k.direitos], exibicoes: k.exibicoes },
    episodios: p.formato === 'filme' ? 1 : p.formato === 'casa' ? 20 : p.episodios, limite: limiteDe(k.id + k.renovacoes, e.dia, comprando, p.qualidade), rodada: 0,
  };
  return prop;
}

// ---------- negociar e assinar ----------
export type Resposta = { aceito: true; contratoId: string; msg: string } | { aceito: false; contra?: number; msg: string };

/** Envia uma oferta de valor. A outra parte aceita, faz contraproposta ou encerra. */
export function negociar(e: Estado, prop: Proposta, valor: number): Resposta {
  const ped = pedido(prop);
  const vendendo = !!prop.licenciante.jogador && !prop.licenciado.jogador;
  const proprio = !!prop.licenciante.jogador && !!prop.licenciado.jogador;
  const aceita = proprio || (vendendo ? valor <= ped * prop.limite : valor >= ped * prop.limite);
  prop.rodada++;
  if (!aceita) {
    // a contraproposta é sempre um valor que a outra parte aceita (vai cedendo a cada rodada)
    const alvo = ped * prop.limite;
    const cede = prop.rodada >= 3 ? 1 : prop.rodada === 2 ? 0.7 : 0.4;
    const contra = vendendo ? Math.floor((ped + (alvo - ped) * cede) / 1000) * 1000 : Math.ceil((ped - (ped - alvo) * cede) / 1000) * 1000;
    const quem = vendendo ? prop.licenciado.nome : prop.licenciante.nome;
    return {
      aceito: false, contra,
      msg: prop.rodada >= 3
        ? `${quem} fez a última oferta: ${dinheiro(contra)}. É pegar ou largar.`
        : `${quem} não aceitou ${dinheiro(valor)} e fez uma contraproposta de ${dinheiro(contra)}.`,
    };
  }
  const erro = executar(e, prop, valor);
  if (typeof erro === 'string' && !erro.startsWith('k')) return { aceito: false, msg: erro };
  return { aceito: true, contratoId: erro as string, msg: 'Contrato assinado pelas duas partes!' };
}

function novoContrato(e: Estado, prop: Proposta, valor: number, programaId: string, canal: string): ContratoLicenca {
  const t = prop.termos;
  const k = condicoes(valor, t);
  const c: ContratoLicenca = {
    id: `k${++e.seq}`, origem: prop.origem, programaId, titulo: prop.titulo, emoji: prop.emoji, licenciante: prop.licenciante, licenciado: prop.licenciado, canal,
    modelo: t.modelo, valor, entrada: k.entrada, royalty: k.royalty, exibicoes: t.exibicoes, direitos: [...t.direitos], dias: t.dias,
    inicio: e.dia, fim: e.dia + t.dias, status: 'ativo', feitas: 0, royaltiesPagos: 0, extras: 0, repasse: 0, exibSemana: 0, renovacoes: 0, assinado: e.dia,
  };
  e.contratosLic = [c, ...(e.contratosLic || [])].slice(0, 120);
  return c;
}

/** Executa o contrato fechado. Devolve o id do contrato ou uma mensagem de erro. */
function executar(e: Estado, prop: Proposta, valor: number): string {
  const eu = jogadorDe(e);
  const t = prop.termos;
  const k = condicoes(valor, t);

  if (prop.origem === 'mercado' || prop.origem === 'preestreia') {
    const p = e.programas[prop.ref];
    if (!p || !e.mercado.includes(p.id)) return 'Esse título saiu do mercado.';
    const futuro = !!p.lancamento && p.lancamento > e.dia;
    if (futuro && prop.origem !== 'preestreia') return `Ainda não lançado: encomende a pré-estreia.`;
    if (eu.caixa < k.entrada) return `Caixa insuficiente: a assinatura custa ${dinheiro(k.entrada)}.`;
    lancar(eu, 'licencas', -k.entrada);
    const c = novoContrato(e, prop, valor, p.id, eu.id);
    if (futuro) { c.inicio = p.lancamento!; c.fim = p.lancamento! + t.dias; }
    eu.acervo.push({ programaId: p.id, restantes: t.exibicoes, episodio: 1, frescor: 1, exibidos: 0, contrato: c.id, ...(t.direitos.includes('exclusivo') ? { exclusivo: true } : {}),
      ...(k.royalty ? { royalty: k.royalty } : {}), ...(futuro ? { aguardando: p.lancamento, estreia: true } : {}) });
    e.mercado = e.mercado.filter((id) => id !== p.id);
    noticiar(e, `📄 Contrato assinado: "${p.titulo}" com ${prop.licenciante.nome} até ${new Date(c.fim * 86_400_000).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}.`, 'bom');
    return c.id;
  }

  if (prop.origem === 'piloto') {
    const pl = listarPilotos(e).find((x) => x.id === prop.ref);
    if (!pl) return 'Esse piloto não está mais disponível.';
    if (eu.caixa < k.entrada) return `Caixa insuficiente: a assinatura custa ${dinheiro(k.entrada)}.`;
    lancar(eu, 'licencas', -k.entrada);
    const g = GENEROS[pl.genero];
    let programaId: string;
    if (pl.proprio && pl.producaoId) {
      const prod = e.producoes?.find((x) => x.id === pl.producaoId);
      if (e.produtora) { e.produtora.caixa += k.entrada; e.produtora.fin.vendas = (e.produtora.fin.vendas || 0) + k.entrada; }
      const p: Programa = { id: `po${++e.seq}`, titulo: pl.titulo, genero: pl.genero, formato: g.formato, qualidade: pl.qualidade, ano: new Date(e.dia * 86_400_000).getUTCFullYear(),
        duracao: pl.duracao, episodios: g.formato === 'casa' ? 0 : pl.episodios, exibicoes: t.exibicoes, classificacao: prod?.classificacao ?? g.classificacao[0], preco: g.formato === 'casa' ? Math.round(pl.pedidoEp * 0.3) : 0, producaoId: pl.producaoId };
      e.programas[p.id] = p;
      programaId = p.id;
      if (prod) { prod.status = 'vendida'; prod.comprador = eu.nome; prod.valorEpisodio = pl.pedidoEp; prod.programaId = p.id; }
    } else {
      const p: Programa = { id: `pp${++e.seq}`, titulo: pl.titulo, genero: pl.genero, formato: g.formato, qualidade: pl.qualidade, ano: new Date(e.dia * 86_400_000).getUTCFullYear(),
        duracao: pl.duracao, episodios: g.formato === 'casa' ? 0 : pl.episodios, exibicoes: t.exibicoes, classificacao: g.classificacao[0], preco: g.formato === 'casa' ? Math.round(pl.pedidoEp * 0.3) : 0, fonte: pl.produtora };
      e.programas[p.id] = p;
      programaId = p.id;
      e.pilotos = (e.pilotos || []).filter((x) => x.id !== pl.id);
    }
    const c = novoContrato(e, prop, valor, programaId, eu.id);
    eu.acervo.push({ programaId, restantes: GENEROS[pl.genero].formato === 'casa' ? -1 : t.exibicoes, episodio: 1, frescor: 1, exibidos: 0, contrato: c.id, ...(t.direitos.includes('exclusivo') ? { exclusivo: true } : {}), ...(k.royalty ? { royalty: k.royalty } : {}) });
    noticiar(e, `📄 ${eu.nome} fechou com ${pl.produtora}: "${pl.titulo}" chega ao acervo.`, 'bom');
    return c.id;
  }

  if (prop.origem === 'saida') {
    const c = e.canais.find((x) => x.id === prop.canal);
    const p = e.programas[prop.ref];
    if (!c || !p) return 'Proposta não encontrada.';
    if (c.acervo.some((i) => i.programaId === p.id)) return `${c.nome} já tem esse programa.`;
    lancar(c, 'licencas', -k.entrada);
    lancar(eu, 'licencas', k.entrada);
    const kk = novoContrato(e, prop, valor, p.id, c.id);
    const extra = p.formato === 'casa'
      ? { apresentador: `apresentador-${(semente(p.id + c.id) % 200)}`, tom: (['familia', 'popular', 'jovem', 'premium'] as const)[semente(c.id + e.dia) % 4] }
      : {};
    c.acervo.push({ programaId: p.id, restantes: t.exibicoes, episodio: 1, frescor: 1, exibidos: 0, royalty: k.royalty || undefined, royaltyPara: eu.id, contrato: kk.id, ...extra });
    montarGradeAuto(e, c, false);
    noticiar(e, `📄 "${p.titulo}" licenciado para a ${c.nome}: ${dinheiro(k.entrada)} na assinatura${k.royalty ? ` + ${dinheiro(k.royalty)} por exibição` : ''}.`, 'bom');
    return kk.id;
  }

  // renovação
  const kk = e.contratosLic?.find((x) => x.id === prop.ref);
  if (!kk) return 'Contrato não encontrado.';
  const pagador = kk.licenciado.jogador ? eu : e.canais.find((x) => x.id === kk.canal);
  if (!pagador) return 'A outra emissora não existe mais.';
  if (pagador === eu && eu.caixa < k.entrada) return `Caixa insuficiente: a renovação custa ${dinheiro(k.entrada)}.`;
  lancar(pagador, 'licencas', -k.entrada);
  if (kk.licenciante.jogador && pagador !== eu) lancar(eu, 'licencas', k.entrada);
  const canal = e.canais.find((x) => x.id === kk.canal);
  Object.assign(kk, {
    valor, entrada: k.entrada, royalty: k.royalty, modelo: t.modelo, direitos: [...t.direitos], dias: t.dias, exibicoes: kk.exibicoes - kk.feitas + t.exibicoes,
    fim: Math.max(kk.fim, e.dia) + t.dias, status: 'ativo', renovacoes: kk.renovacoes + 1, pedidoRenovacao: undefined, assinado: e.dia,
  });
  if (canal) {
    let item = canal.acervo.find((i) => i.programaId === kk.programaId);
    if (!item) {
      item = { programaId: kk.programaId, restantes: 0, episodio: 1, frescor: 1, exibidos: 0, contrato: kk.id };
      canal.acervo.push(item);
    }
    item.restantes = Math.max(0, item.restantes) + t.exibicoes;
    item.royalty = k.royalty || undefined;
    if (kk.licenciante.jogador) { item.royaltyPara = eu.id; montarGradeAuto(e, canal, false); }
  }
  noticiar(e, `🔁 Contrato de "${kk.titulo}" renovado até ${new Date(kk.fim * 86_400_000).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}.`, 'bom');
  return kk.id;
}

/** Encerra antes do prazo (sem reembolso). */
export function encerrarContrato(e: Estado, id: string): string | null {
  const k = e.contratosLic?.find((x) => x.id === id);
  if (!k) return 'Contrato não encontrado.';
  const c = e.canais.find((x) => x.id === k.canal);
  if (c) removerDoAcervo(c, k.programaId);
  if (c && !c.jogador) montarGradeAuto(e, c, false);
  k.status = 'encerrado';
  k.fim = Math.min(k.fim, e.dia);
  return null;
}

// ---------- dia a dia ----------
export const contratoDoItem = (e: Estado, item: ItemAcervo) => (item.contrato ? e.contratosLic?.find((k) => k.id === item.contrato) : undefined);

/** Cada exibição conta no contrato. */
export function registrarExibicaoContrato(e: Estado, item: ItemAcervo) {
  const k = contratoDoItem(e, item);
  if (!k) return;
  k.feitas++;
  k.exibSemana++;
  if (item.royalty) k.royaltiesPagos += item.royalty;
}

/** Vencimentos, avisos e pedidos de renovação. */
export function diaDosContratos(e: Estado) {
  const eu = jogadorDe(e);
  for (const k of e.contratosLic || []) {
    if (k.status === 'ativo' && k.fim - e.dia === 3 && k.licenciado.jogador) {
      noticiar(e, `⏳ O contrato de "${k.titulo}" com ${k.licenciante.nome} vence em 3 dias. Renove em Contratos.`, 'info');
    }
    if (k.status === 'ativo' && k.fim < e.dia) {
      k.status = 'vencido';
      const c = e.canais.find((x) => x.id === k.canal);
      if (c) removerDoAcervo(c, k.programaId);
      if (k.licenciado.jogador) {
        noticiar(e, `📄 O contrato de "${k.titulo}" venceu e o programa saiu da grade. Dá para renovar em até 7 dias.`, 'ruim');
      } else if (c) {
        montarGradeAuto(e, c, false);
        const quer = Math.random() < 0.35 + Math.min(0.5, k.feitas / Math.max(1, k.exibicoes) * 0.4);
        if (quer) {
          k.pedidoRenovacao = Math.round((k.valor * (0.85 + Math.random() * 0.4)) / 1000) * 1000;
          noticiar(e, `🔁 A ${c.nome} quer renovar "${k.titulo}" e oferece ${dinheiro(k.pedidoRenovacao)}. Veja em Contratos.`, 'bom');
        } else noticiar(e, `📄 A licença de "${k.titulo}" para a ${c.nome} venceu e eles não quiseram renovar.`, 'info');
      }
    }
    if (k.status === 'vencido' && e.dia - k.fim > 7) k.status = 'encerrado';
  }
  // pilotos novos das produtoras
  atualizarPilotos(e);
  void eu;
}

/** Produtos e streaming rendem toda semana para quem exibe; 15% vai para o dono. */
export function semanaDosContratos(e: Estado) {
  const eu = jogadorDe(e);
  const f = fator(e);
  for (const k of e.contratosLic || []) {
    if (k.status !== 'ativo') continue;
    const p = e.programas[k.programaId];
    const q = (p?.qualidade || 50) / 50;
    let renda = 0;
    if (k.direitos.includes('produtos')) renda += k.exibSemana * 6000 * f * q;
    if (k.direitos.includes('streaming') && k.exibSemana > 0) renda += 12000 * f * q;
    k.exibSemana = 0;
    renda = mil(renda);
    if (!renda) continue;
    const repasse = mil(renda * 0.15);
    k.extras += renda - repasse;
    k.repasse += repasse;
    const quemExibe = e.canais.find((x) => x.id === k.canal);
    if (quemExibe) lancar(quemExibe, 'licencas', renda - repasse);
    if (k.licenciante.jogador && !k.licenciado.jogador) lancar(eu, 'licencas', repasse);
  }
}

/** Lucro (ou custo) do contrato para o jogador até agora. */
export function resultadoContrato(k: ContratoLicenca) {
  if (k.licenciante.jogador && !k.licenciado.jogador) return k.entrada + k.royaltiesPagos + k.repasse;
  return k.extras - k.entrada - k.royaltiesPagos;
}

// ---------- pilotos das produtoras ----------
export interface PilotoNPC {
  id: string;
  titulo: string;
  genero: GeneroId;
  produtora: string;
  cor: string;
  logo?: string;
  logline: string;
  qualidade: number;
  episodios: number;
  duracao: number;
  pedidoEp: number;
  expira: number;
  elenco: string[];
  proprio?: boolean;
  producaoId?: string;
}

const HEROIS = ['Uma jovem médica', 'Um detetive aposentado', 'Duas irmãs', 'Um menino curioso', 'Uma cantora do interior', 'Um chef falido', 'Uma turma de amigos', 'Um robô doméstico', 'Uma família inteira', 'Um professor rebelde'];
const OBJETIVOS = ['precisa salvar a escola do bairro', 'descobre um segredo de família', 'tenta ganhar o maior concurso do país', 'precisa voltar para casa', 'recebe uma herança misteriosa', 'investiga um desaparecimento', 'monta uma banda', 'abre um restaurante'];
const AMEACAS = ['antes que seja tarde demais', 'enquanto o amor complica tudo', 'com um rival no caminho', 'sem que ninguém desconfie', 'em plena noite de carnaval', 'contra o relógio'];

function gerarPiloto(e: Estado): PilotoNPC {
  const generos = Object.keys(GENEROS) as GeneroId[];
  const genero = sortear(generos.filter((g) => GENEROS[g].formato !== 'casa' || Math.random() < 0.35));
  const g = GENEROS[genero];
  const q = Math.round(Math.max(15, Math.min(96, 30 + Math.random() * 45 + Math.random() * 20)));
  const produtora = sortear(PRODUTORAS_NPC.filter((x) => !x.includes('Distribuidora')));
  const episodios = g.formato === 'filme' ? 1 : g.formato === 'casa' ? 20 : genero === 'novela' ? entre(40, 90) : entre(8, 24);
  const duracao = entre(g.duracao[0], g.duracao[1]);
  const f = fator(e);
  const titulo = `${sortear(g.palavrasA)} ${sortear(g.palavrasB)}`;
  const elenco = g.formato === 'casa'
    ? [talento('apresentador', entre(0, CATEGORIAS.apresentador.total - 1)).id]
    : [talento('ator', entre(0, 5299)).id, talento('ator', entre(0, 5299)).id, talento('diretor', entre(0, 1499)).id];
  return {
    id: `pl${++e.seq}`, titulo, genero, produtora, cor: `hsl(${semente(produtora) % 360} 60% 45%)`,
    logline: `${sortear(HEROIS)} ${sortear(OBJETIVOS)} ${sortear(AMEACAS)}.`,
    qualidade: q, episodios, duracao, elenco,
    pedidoEp: mil((20000 + q * q * (g.formato === 'filme' ? 160 : 22)) * f * (duracao / 45)),
    expira: e.dia + entre(4, 10),
  };
}

export function atualizarPilotos(e: Estado) {
  e.pilotos = (e.pilotos || []).filter((x) => x.expira >= e.dia);
  const novos = e.pilotos.length < 4 ? 3 : Math.random() < 0.6 ? 1 : 0;
  for (let i = 0; i < novos && e.pilotos.length < 10; i++) e.pilotos.unshift(gerarPiloto(e));
}

/** Pilotos à venda: das produtoras do mercado e da sua própria produtora (se tiver). */
export function listarPilotos(e: Estado): PilotoNPC[] {
  const meus: PilotoNPC[] = (e.producoes || []).filter((p) => (p.status === 'piloto' || p.status === 'oferecida') && e.produtora).map((p) => ({
    id: `own:${p.id}`, producaoId: p.id, proprio: true, titulo: p.titulo || 'Sem título', genero: p.genero, produtora: e.produtora!.nome, cor: e.produtora!.cor, logo: e.produtora!.logo,
    logline: p.logline || p.sinopse.slice(0, 140), qualidade: p.qualidade || 40, episodios: p.episodios, duracao: p.duracao,
    pedidoEp: mil((p.custoEpisodio || 50000) * 1.4), expira: e.dia + 30,
    elenco: [...p.personagens.map((c) => c.atorId).filter((x): x is string => !!x), ...(p.diretorId ? [p.diretorId] : [])],
  }));
  return [...meus, ...(e.pilotos || [])];
}

/** Venda da sua produtora para uma emissora robô: registra a folha do contrato. */
export function contratoVendaProdutora(e: Estado, titulo: string, genero: GeneroId, programaId: string, canal: Canal, valor: number, exibicoes: number): ContratoLicenca {
  const pr = e.produtora!;
  const prop: Proposta = {
    origem: 'piloto', ref: programaId, titulo, emoji: GENEROS[genero].emoji, genero, qualidade: e.programas[programaId]?.qualidade || 40,
    licenciante: { nome: pr.nome, cor: pr.cor, logo: pr.logo, tipo: 'produtora', jogador: true }, licenciado: parteCanal(canal),
    base: valor, termos: { modelo: 'licenca', dias: 180, direitos: [...janelaPadrao(canal), 'reprise'], exibicoes }, episodios: exibicoes, limite: 1, rodada: 1,
  };
  return novoContrato(e, prop, valor, programaId, canal.id);
}

/** Programa da casa contratado de uma produtora: contrato de produção (90 dias), custo por exibição. */
export function contratoProducao(e: Estado, p: Programa, c: Canal): ContratoLicenca {
  const prop: Proposta = {
    origem: 'producao', ref: p.id, titulo: p.titulo, emoji: GENEROS[p.genero].emoji, genero: p.genero, qualidade: p.qualidade,
    licenciante: parteDistribuidora(p.fonte || 'Produtora parceira'), licenciado: parteJogador(c), base: p.preco,
    termos: { modelo: 'licenca', dias: 90, direitos: janelaPadrao(c), exibicoes: 90 }, episodios: 90, limite: 1, rodada: 1,
  };
  const k = novoContrato(e, prop, p.preco, p.id, c.id);
  k.entrada = 0;
  return k;
}
