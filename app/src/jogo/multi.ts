// Multiplayer jogável: a emissora do jogador roda no aparelho com o mesmo motor do single,
// e as outras emissoras da região entram na disputa de audiência pela grade que cada uma publica no servidor.
import { GENEROS, REGIOES } from './dados';
import { preencherAnuncios, minutosDe } from './anuncios';
import { horasProgramadas, invalidarLinha, jogadorDe, novoJogo, noticiar } from './motor';
import { avaliarPauta, diaDaGrade, tipoDePauta } from './pauta';
import type { PublicoCanal } from './tipos';
import type { Canal, Estado, GeneroId, Programa, Slot } from './tipos';

/** Emissora como vem do servidor (tabela emissoras). */
export interface EmissoraServidor {
  id: string;
  dono: string;
  nome: string;
  cor: string;
  logo: string | null;
  tipo: 'aberta' | 'cabo' | 'dupla';
  regiao: string;
  numero: number | null;
  concessao: boolean;
  transmissor: string | null;
  contrato_cabo: boolean;
  no_ar: boolean;
  caixa: number;
  prestigio: number;
  cobertura: number;
  assinantes: number;
  grade_pub?: GradePublicada | null;
  grade_horas?: number;
  aud_pub?: number;
  aud_semana?: number;
  trofeus?: number;
  publico?: PublicoCanal | null;
  /** operadora de cabo de jogador (tabela redes) */
  operadora?: string | null;
}

/** Grade publicada: 7 dias × 24 horas. Programa: título, gênero, qualidade, duração, classificação, episódios e intervalos [minuto, duração]. */
export type HoraPublicada = null | { t: string; g: GeneroId; q: number; d: number; c: number; e?: number; f?: number; i: [number, number][] } | { a: number };
export type GradePublicada = HoraPublicada[][];

/** Primeiro jogo do multiplayer: sem emissoras robôs, com os dados da emissora no servidor. */
export function novoJogoMulti(em: EmissoraServidor, quando = new Date()): Estado {
  const e = novoJogo({ nome: em.nome, cor: em.cor, tipo: em.tipo, regiao: em.regiao, logo: em.logo || undefined }, quando);
  e.modo = 'multi';
  e.canais = e.canais.filter((c) => c.jogador);
  const manter = new Set(e.mercado);
  Object.keys(e.programas).forEach((id) => { if (!manter.has(id)) delete e.programas[id]; });
  e.noticias = [];
  e.social = [];
  noticiar(e, `Bem-vindo ao multiplayer! Aqui você disputa audiência com as emissoras de outros jogadores de ${REGIOES.find((r) => r.id === em.regiao)?.nome}.`, 'bom');
  aplicarServidor(e, em, true);
  return e;
}

/** Diferença entre o caixa do aparelho e o último confirmado pelo servidor. */
export const pendente = (e: Estado) => (e.online ? jogadorDe(e).caixa - e.online.caixaBase : 0);

/** Copia para o jogo os dados que mandam no servidor (implantação e caixa). */
export function aplicarServidor(e: Estado, em: EmissoraServidor, tudo = false) {
  const eu = jogadorDe(e);
  const falta = pendente(e);
  if (tudo || eu.transmissor !== em.transmissor) eu.cobertura = Number(em.cobertura);
  if (tudo || eu.contratoCabo !== em.contrato_cabo) eu.assinantes = Number(em.assinantes);
  if (tudo) eu.prestigio = em.prestigio;
  eu.nome = em.nome;
  eu.cor = em.cor;
  eu.logo = em.logo || undefined;
  eu.tipo = em.tipo;
  eu.publico = em.tipo === 'cabo' ? em.publico || eu.publico || 'livre' : 'livre';
  eu.numero = em.numero || 0;
  eu.concessao = em.concessao;
  eu.transmissor = em.transmissor;
  eu.contratoCabo = em.contrato_cabo;
  if (em.no_ar && !eu.noAr) noticiar(e, `📡 ${eu.nome} entrou no ar! Boa sorte na disputa pela audiência.`, 'bom');
  eu.noAr = em.no_ar;
  e.online = { ...(e.online || {}), id: em.id, caixaBase: Number(em.caixa) };
  eu.caixa = Number(em.caixa) + (tudo ? 0 : falta);
}

/** Resposta do servidor depois de enviar `enviado`: o que sobrou de pendente continua no aparelho. */
export function confirmarSincronia(e: Estado, em: EmissoraServidor, enviado: number) {
  const eu = jogadorDe(e);
  const restante = pendente(e) - enviado;
  e.online = { ...(e.online || {}), id: em.id, caixaBase: Number(em.caixa) };
  eu.caixa = Number(em.caixa) + restante;
}

/** Grade compacta para publicar (as outras emissoras usam para calcular a audiência). */
export function gradeParaPublicar(e: Estado): GradePublicada {
  const eu = jogadorDe(e);
  return eu.grade.map((dia, d) => dia.map((slot, hora): HoraPublicada => {
    if (!slot) return null;
    if (slot.tipo === 'anuncios') return { a: minutosDe(slot.anuncios) };
    const p = e.programas[slot.p];
    if (!p) return null;
    return {
      t: p.titulo.slice(0, 60), g: p.genero, q: Math.round(p.qualidade), d: p.duracao, c: p.classificacao,
      ...(slot.eps && slot.eps > 1 ? { e: slot.eps } : {}),
      ...(tipoDePauta(p) ? { f: Math.round(avaliarPauta(e, eu, slot, p, hora, diaDaGrade(e, d)).fator * 100) / 100 } : {}),
      i: slot.intervalos.map((x) => [x.apos, minutosDe(x.anuncios)] as [number, number]),
    };
  }));
}
export const horasParaPublicar = (e: Estado) => horasProgramadas(e, jogadorDe(e));

/** Troca as emissoras dos outros jogadores pelas que vieram do servidor. */
export function atualizarRemotos(e: Estado, lista: EmissoraServidor[], donos: Record<string, string> = {}) {
  const meu = e.online?.id;
  e.canais = e.canais.filter((c) => !c.remoto);
  Object.keys(e.programas).forEach((id) => { if (id.startsWith('r:')) delete e.programas[id]; });
  for (const em of lista) {
    if (em.id === meu) continue;
    const c: Canal = {
      id: `r:${em.id}`, nome: em.nome, cor: em.cor, logo: em.logo || undefined, tipo: em.tipo, jogador: false, remoto: true,
      donoNome: donos[em.dono], publico: em.tipo === 'cabo' ? em.publico || 'livre' : 'livre', numero: em.numero || 0, noAr: em.no_ar && !!em.grade_pub, concessao: em.concessao,
      transmissor: em.transmissor, contratoCabo: em.contrato_cabo, caixa: 0, prestigio: em.prestigio,
      cobertura: Number(em.cobertura), assinantes: Number(em.assinantes), acervo: [],
      grade: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => null)),
      nivelComercial: 1, contratos: [], emprestimo: 0, somaPontos: 0, horasMedidas: 0, fin: {},
    };
    const ids = new Map<string, string>();
    (em.grade_pub || []).slice(0, 7).forEach((dia, d) => (dia || []).slice(0, 24).forEach((h, hora) => {
      if (!h) return;
      if ('a' in h) {
        c.grade[d][hora] = { tipo: 'anuncios', anuncios: preencherAnuncios(Math.min(60, Math.max(0, h.a)) * 60, hora) };
        return;
      }
      if (!GENEROS[h.g]) return;
      const chave = `${h.t}|${h.g}|${h.q}|${h.d}|${h.c}`;
      let pid = ids.get(chave);
      if (!pid) {
        pid = `r:${em.id}:${ids.size}`;
        ids.set(chave, pid);
        const p: Programa = {
          id: pid, titulo: String(h.t || '').slice(0, 60), genero: h.g, formato: GENEROS[h.g].formato,
          qualidade: Math.max(0, Math.min(100, Number(h.q) || 0)), ano: 2026, duracao: Math.max(5, Math.min(240, Number(h.d) || 30)),
          episodios: 999, exibicoes: -1, classificacao: Number(h.c) || 0, preco: 0,
        };
        e.programas[pid] = p;
        c.acervo.push({ programaId: pid, restantes: -1, episodio: 1, frescor: 0.9, exibidos: 1 });
      }
      const slot: Slot = {
        tipo: 'programa', p: pid,
        intervalos: (h.i || []).slice(0, 8).map(([apos, min], k) => ({ apos: Number(apos) || 1, anuncios: preencherAnuncios(Math.min(30, Math.max(0, Number(min) || 0)) * 60, hora + k) })),
        ...(h.e && h.e > 1 ? { eps: Math.min(6, h.e) } : {}),
        ...(h.f ? { fator: Math.max(0.6, Math.min(1.3, Number(h.f) || 1)) } : {}),
      };
      c.grade[d][hora] = slot;
    }));
    invalidarLinha(c);
    e.canais.push(c);
  }
}

/** Produções de outros jogadores que a emissora comprou: entram no acervo. */
export interface CompraServidor { id: string; titulo: string; genero: GeneroId; qualidade: number | null; episodios: number; duracao: number; dados?: { classificacao?: number } }
export function importarCompras(e: Estado, compras: CompraServidor[]) {
  const eu = jogadorDe(e);
  for (const x of compras) {
    const pid = `mp:${x.id}`;
    if (!e.online || e.online.importados?.includes(x.id) || !GENEROS[x.genero]) continue;
    e.online.importados = [...(e.online.importados || []), x.id];
    const g = GENEROS[x.genero];
    const p: Programa = {
      id: pid, titulo: x.titulo, genero: x.genero, formato: g.formato, qualidade: x.qualidade ?? 40, ano: 2026, duracao: x.duracao,
      episodios: g.formato === 'casa' ? 0 : x.episodios, exibicoes: x.episodios * 3, classificacao: x.dados?.classificacao ?? g.classificacao[0], preco: 0,
    };
    e.programas[pid] = p;
    eu.acervo.push({ programaId: pid, restantes: p.exibicoes, episodio: 1, frescor: 1, exibidos: 0 });
    noticiar(e, `"${x.titulo}", comprada de uma produtora, chegou ao seu acervo.`, 'bom');
  }
}
