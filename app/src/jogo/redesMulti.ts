// Operadoras de cabo e streamings no multiplayer: a rede roda no aparelho do dono e publica
// no servidor os números que as emissoras e os rivais precisam ver (clientes, nota, sinal, falha).
import { REGIOES } from './dados';
import { jogadorDe, noticiar } from './motor';
import { novoJogoMulti, type EmissoraServidor } from './multi';
import { fundarRede, garantirRedes, minhaRede, trocarOperadora, type Rede, type TipoRede } from './redes';
import type { Estado } from './tipos';

/** Rede como vem do servidor (tabela redes). */
export interface RedeServidor {
  id: string;
  dono: string;
  tipo: TipoRede;
  nome: string;
  cor: string;
  logo: string | null;
  regiao: string;
  clientes: number;
  avaliacao: number;
  qualidade: number;
  preco: number;
  evento: Rede['evento'] | null;
  caixa: number;
}

/** Jogo da rede no multiplayer: o motor do single sem emissoras robôs; a sede da rede é invisível. */
export function novoJogoRede(rs: RedeServidor, quando = new Date()): Estado {
  const sede: EmissoraServidor = {
    id: `sede:${rs.id}`, dono: rs.dono, nome: rs.nome, cor: rs.cor, logo: rs.logo, tipo: 'cabo', regiao: rs.regiao, numero: null,
    concessao: false, transmissor: null, contrato_cabo: false, no_ar: false, caixa: 0, prestigio: 0, cobertura: 0, assinantes: 0,
  };
  const e = novoJogoMulti(sede, quando);
  e.modo = 'rede';
  e.noticias = [];
  const r = fundarRede(e, rs.tipo, rs.nome, rs.cor, rs.logo || undefined);
  r.id = rs.id;
  r.clientes = Number(rs.clientes) || r.clientes;
  noticiar(e, `Bem-vindo! Sua ${rs.tipo === 'cabo' ? 'operadora' : 'plataforma'} disputa clientes com as redes de outros jogadores de ${REGIOES.find((x) => x.id === rs.regiao)?.nome}.`, 'bom');
  aplicarRedeServidor(e, rs, true);
  return e;
}

export const pendenteRede = (e: Estado) => {
  const r = minhaRede(e);
  return r && e.online ? r.caixa - e.online.caixaBase : 0;
};

/** Dados que mandam no servidor (caixa e identidade) → jogo. */
export function aplicarRedeServidor(e: Estado, rs: RedeServidor, tudo = false) {
  const r = minhaRede(e);
  if (!r) return;
  const falta = pendenteRede(e);
  r.id = rs.id;
  r.nome = rs.nome;
  r.cor = rs.cor;
  r.logo = rs.logo || undefined;
  e.online = { ...(e.online || {}), id: rs.id, caixaBase: Number(rs.caixa) };
  r.caixa = Number(rs.caixa) + (tudo ? 0 : falta);
  if (tudo) r.clientes = Number(rs.clientes) || r.clientes;
}

export function confirmarRede(e: Estado, rs: RedeServidor, enviado: number) {
  const r = minhaRede(e);
  if (!r) return;
  const restante = pendenteRede(e) - enviado;
  e.online = { ...(e.online || {}), id: rs.id, caixaBase: Number(rs.caixa) };
  r.caixa = Number(rs.caixa) + restante;
  // o servidor limita o crescimento: fica com o número dele se o aparelho passou do teto
  if (Number(rs.clientes) < r.clientes - 0.001) r.clientes = Number(rs.clientes);
}

/** O que a rede publica para os outros jogadores. */
export function numerosDaRede(e: Estado) {
  const r = minhaRede(e)!;
  const agora = e.dia * 1440 + e.minuto;
  const ev = r.evento && r.evento.ate > agora ? r.evento : null;
  return {
    p_delta: Math.round(pendenteRede(e)), p_clientes: Math.round(r.clientes * 1000) / 1000, p_avaliacao: Math.round(r.avaliacao * 100) / 100,
    p_qualidade: Math.round(r.qualidade), p_preco: r.preco, p_evento: ev,
  };
}

/** Rede de outro jogador vista daqui: só números, sem simulação local. */
function redeRemota(rs: RedeServidor): Rede {
  return {
    id: rs.id, tipo: rs.tipo, nome: rs.nome, cor: rs.cor, logo: rs.logo || undefined, jogador: false, remoto: true,
    clientes: Number(rs.clientes), capacidade: Number(rs.clientes) * 1.3, qualidade: Number(rs.qualidade), cobertura: 1,
    preco: rs.preco, tecnicos: 0, atendentes: 0, fila: 0, resolvidosSemana: 0, chamadosSemana: 0, avaliacao: Number(rs.avaliacao),
    reclamacoes: [], pesquisas: [], pacote: [], catalogo: [], caixa: 0, fin: {}, historico: [],
    evento: rs.evento || undefined,
  } as Rede;
}

/** Troca as redes de jogadores (remotas) pela lista mais recente do servidor. */
export function atualizarRedesRemotas(e: Estado, lista: RedeServidor[]) {
  garantirRedes(e);
  const minha = e.modo === 'rede' ? e.online?.id : undefined;
  e.redes = e.redes!.filter((r) => !r.remoto);
  for (const rs of lista) if (rs.id !== minha && !e.redes.some((r) => r.id === rs.id)) e.redes.push(redeRemota(rs));
}

/** Emissora do multiplayer: aplica a operadora escolhida no servidor. */
export function aplicarOperadora(e: Estado, operadora: string | null | undefined) {
  const eu = jogadorDe(e);
  if (operadora) {
    if (eu.operadora !== operadora && e.redes?.some((r) => r.id === operadora)) {
      trocarOperadora(e, eu, operadora);
      noticiar(e, `🛰️ Seu canal agora é transmitido pela ${e.redes.find((r) => r.id === operadora)!.nome}.`, 'info');
    }
  } else if (eu.operadora && !e.redes?.some((r) => r.id === eu.operadora && !r.remoto)) {
    eu.operadora = undefined; // a operadora de jogador saiu: o motor escolhe uma da região
  }
}

/** Rede do multiplayer: emissoras de jogadores que transmitem por ela. */
export function marcarEmissorasDaRede(e: Estado, ids: string[]) {
  const r = minhaRede(e);
  if (!r) return;
  const set = new Set(ids.map((id) => `r:${id}`));
  for (const c of e.canais) if (c.remoto) c.operadora = set.has(c.id) ? r.id : undefined;
  r.pacote = r.pacote.filter((k) => !k.emissora || set.has(k.emissora));
  for (const c of e.canais) if (set.has(c.id) && !r.pacote.some((k) => k.emissora === c.id)) {
    r.pacote.push({ id: `em-${c.id}`, nome: c.nome, nicho: 'Emissora', popularidade: Math.round(c.prestigio), custo: 0, incluido: true, emissora: c.id });
  }
}
