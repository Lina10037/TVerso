// Função Produtora no single player: você cria programas e vende para as emissoras robôs.
import { GENEROS, entre, dinheiro } from './dados';
import { fator, jogadorDe, montarGradeAuto, noticiar, novoJogo, type ConfigJogo } from './motor';
import { contratoVendaProdutora } from './contratos';
import { avaliar, custoEpisodio, novaProducao, type Producao } from './producao';
import type { Estado, OfertaProducao, Programa } from './tipos';
import type { GeneroId } from './tipos';

const mil = (v: number) => Math.round(v / 1000) * 1000;
const novoId = (e: Estado, prefixo: string) => `${prefixo}${++e.seq}`;

export interface ConfigProdutora { nome: string; cor: string; logo?: string; regiao: string }

/** Cria a produtora. Se ainda não existe um mundo (região com emissoras), cria um. */
export function fundarProdutora(e: Estado | null, cfg: ConfigProdutora): Estado {
  const mundo = e || novoJogo({ nome: cfg.nome, cor: cfg.cor, tipo: 'aberta', regiao: cfg.regiao } as ConfigJogo);
  mundo.produtora = { nome: cfg.nome, cor: cfg.cor, logo: cfg.logo, caixa: mil(4_000_000 * fator(mundo)), prestigio: 20, fin: {} };
  mundo.producoes = mundo.producoes || [];
  mundo.ofertasProd = [];
  noticiar(mundo, `A produtora ${cfg.nome} abriu as portas! Crie sua primeira produção.`, 'bom');
  return mundo;
}

function lancarProd(e: Estado, cat: string, valor: number) {
  const p = e.produtora!;
  p.caixa += valor;
  p.fin[cat] = (p.fin[cat] || 0) + valor;
}

export function criarProducao(e: Estado, genero: GeneroId = 'drama') {
  const p = novaProducao(novoId(e, 'prod'), genero);
  e.producoes = [...(e.producoes || []), p];
  return p.id;
}

/** Salva as alterações de um rascunho. */
export function salvarProducao(e: Estado, p: Producao): string | null {
  const lista = e.producoes || [];
  const i = lista.findIndex((x) => x.id === p.id);
  if (i < 0) return 'Produção não encontrada.';
  if (lista[i].status !== 'rascunho') return 'Só dá para editar rascunhos.';
  lista[i] = p;
  return null;
}

export function excluirProducao(e: Estado, id: string): string | null {
  const p = e.producoes?.find((x) => x.id === id);
  if (!p) return 'Produção não encontrada.';
  if (p.status === 'vendida') return 'Produções vendidas não podem ser apagadas.';
  e.producoes = e.producoes!.filter((x) => x.id !== id);
  e.ofertasProd = (e.ofertasProd || []).filter((o) => o.producaoId !== id);
  return null;
}

/** Produz o episódio piloto: paga o custo de 1 episódio e define a qualidade. */
export function produzirPiloto(e: Estado, id: string): string | null {
  const p = e.producoes?.find((x) => x.id === id);
  if (!p || !e.produtora) return 'Produção não encontrada.';
  if (p.status !== 'rascunho') return 'O piloto já foi produzido.';
  if (!p.titulo.trim()) return 'Dê um título à produção.';
  if (!p.roteiro.trim()) return 'Escreva ou encomende o roteiro do piloto.';
  if (!p.personagens.some((c) => c.atorId)) return 'Contrate pelo menos um ator.';
  if (!p.diretorId) return 'Contrate um diretor.';
  const custo = custoEpisodio(p);
  if (e.produtora.caixa < custo) return `Caixa insuficiente: o piloto custa ${dinheiro(custo)}.`;
  lancarProd(e, 'producao', -custo);
  p.custoEpisodio = custo;
  p.qualidade = avaliar(p).qualidade;
  p.status = 'piloto';
  noticiar(e, `Piloto de "${p.titulo}" pronto! Nota técnica ${p.qualidade}. Ofereça às emissoras.`, 'bom');
  return null;
}

export function oferecerProducao(e: Estado, id: string): string | null {
  const p = e.producoes?.find((x) => x.id === id);
  if (!p) return 'Produção não encontrada.';
  if (p.status !== 'piloto') return 'Produza o piloto primeiro.';
  p.status = 'oferecida';
  noticiar(e, `"${p.titulo}" foi apresentada às emissoras. Aguarde as propostas.`, 'info');
  return null;
}

/** Chamado de hora em hora pelo motor: as emissoras robôs avaliam as produções à venda. */
export function rodadaDeOfertas(e: Estado) {
  if (!e.produtora || !e.producoes) return;
  const rivais = e.canais.filter((c) => !c.jogador && c.noAr);
  e.producoes.filter((p) => p.status === 'oferecida').forEach((p) => {
    const ofertas = (e.ofertasProd || []).filter((o) => o.producaoId === p.id);
    if (ofertas.length >= rivais.length || Math.random() > 0.45) return;
    const q = p.qualidade || 0;
    const interesse = q / 100 + e.produtora!.prestigio / 300;
    const canal = rivais.find((c) => !ofertas.some((o) => o.canalId === c.id));
    if (!canal) return;
    if (Math.random() > interesse + 0.15) {
      if (Math.random() < 0.3) noticiar(e, `${canal.nome} assistiu ao piloto de "${p.titulo}" e não se interessou.`, 'ruim');
      return;
    }
    const valor = mil((p.custoEpisodio || 50_000) * (0.85 + q / 100) * (0.8 + Math.random() * 0.5) * (1 + e.produtora!.prestigio / 200));
    const oferta: OfertaProducao = { id: novoId(e, 'of'), producaoId: p.id, canalId: canal.id, canalNome: canal.nome, valorEpisodio: valor, expiraDia: e.dia + entre(2, 4) };
    e.ofertasProd = [...(e.ofertasProd || []), oferta];
    noticiar(e, `📨 ${canal.nome} quer "${p.titulo}": ${dinheiro(valor)} por episódio.`, 'bom');
  });
}

/** Aceita a proposta: a emissora paga, você produz os episódios e o programa entra na grade dela. */
export function aceitarOfertaProducao(e: Estado, ofertaId: string): string | null {
  const o = e.ofertasProd?.find((x) => x.id === ofertaId);
  const p = o && e.producoes?.find((x) => x.id === o.producaoId);
  const canal = o && e.canais.find((c) => c.id === o.canalId);
  if (!o || !p || !canal || !e.produtora) return 'Proposta indisponível.';
  if (p.status !== 'oferecida') return 'Essa produção não está mais à venda.';
  const receita = o.valorEpisodio * p.episodios;
  const custoRestante = (p.custoEpisodio || 0) * (p.episodios - 1);
  lancarProd(e, 'vendas', receita);
  lancarProd(e, 'producao', -custoRestante);

  const g = GENEROS[p.genero];
  const filme = g.formato === 'filme' || p.episodios <= 1;
  const programa: Programa = {
    id: novoId(e, 'p'), titulo: p.titulo, genero: p.genero, formato: filme ? 'filme' : 'serie', qualidade: p.qualidade || 40,
    ano: new Date(e.dia * 86_400_000).getUTCFullYear(), duracao: p.duracao, episodios: filme ? 1 : p.episodios,
    exibicoes: filme ? 4 : p.episodios, classificacao: p.classificacao, preco: receita, producaoId: p.id,
    tech: p.efeitos >= 3 ? '4K' : p.efeitos >= 2 ? 'HD' : 'SD',
  };
  e.programas[programa.id] = programa;
  const contrato = contratoVendaProdutora(e, p.titulo, p.genero, programa.id, canal, receita, programa.exibicoes);
  canal.acervo.push({ programaId: programa.id, restantes: programa.exibicoes, episodio: 1, frescor: 1, exibidos: 0, contrato: contrato.id });
  montarGradeAuto(e, canal, false);

  p.status = 'vendida';
  p.comprador = canal.nome;
  p.valorEpisodio = o.valorEpisodio;
  p.programaId = programa.id;
  p.audiencia = { soma: 0, n: 0 };
  e.ofertasProd = (e.ofertasProd || []).filter((x) => x.producaoId !== p.id);
  e.produtora.prestigio = Math.min(100, e.produtora.prestigio + 3);
  noticiar(e, `🤝 "${p.titulo}" vendida para a ${canal.nome}! Lucro: ${dinheiro(receita - custoRestante)}. Já está na grade da emissora.`, 'bom');
  return null;
}

export function recusarOfertaProducao(e: Estado, ofertaId: string) {
  e.ofertasProd = (e.ofertasProd || []).filter((x) => x.id !== ofertaId);
}

/** Todo dia: propostas vencem. */
export function diaDaProdutora(e: Estado) {
  if (!e.ofertasProd) return;
  e.ofertasProd = e.ofertasProd.filter((o) => o.expiraDia >= e.dia);
}

/** Toda semana: custo do escritório e prestígio pela audiência das produções no ar. */
export function semanaDaProdutora(e: Estado) {
  if (!e.produtora) return;
  lancarProd(e, 'custosFixos', -mil(80_000 * fator(e)));
  (e.producoes || []).forEach((p) => {
    if (p.status !== 'vendida' || !p.audiencia?.n) return;
    const media = p.audiencia.soma / p.audiencia.n;
    if (media >= 3) e.produtora!.prestigio = Math.min(100, e.produtora!.prestigio + 2);
    else if (media >= 1.5) e.produtora!.prestigio = Math.min(100, e.produtora!.prestigio + 1);
  });
  e.produtora.fin = {};
}

/** Pontos de audiência de uma produção do jogador que está no ar (chamado a cada minuto). */
export function registrarAudienciaProducao(e: Estado, producaoId: string, pontos: number) {
  const p = e.producoes?.find((x) => x.id === producaoId);
  if (!p) return;
  p.audiencia = p.audiencia || { soma: 0, n: 0 };
  p.audiencia.soma += pontos;
  p.audiencia.n++;
}

export const temProdutora = (e: Estado | null) => !!e?.produtora;
export { jogadorDe };
