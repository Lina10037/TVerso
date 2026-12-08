// Fase 3 e 4 para a emissora do jogador: elenco fixo (talentos contratados) e estúdio próprio (originais com roteiro).
import { GENEROS, dinheiro } from './dados';
import { fator, jogadorDe, lancar, montarGradeAuto, noticiar } from './motor';
import { avaliar, custoEpisodio, novaProducao, respostaTalento, type Producao } from './producao';
import { porId } from './talentos';
import { efeito } from './pesquisa';
import type { Estado, GeneroId, Licenca, Programa } from './tipos';

const novoId = (e: Estado, prefixo: string) => `${prefixo}${++e.seq}`;
/** Salário semanal de quem entra no elenco fixo: 3 cachês de episódio. */
export const salarioDe = (cache: number) => Math.round((cache * 3) / 1000) * 1000;
export const MAX_ELENCO = 8;

// ---------- elenco fixo ----------
/** Tenta contratar um talento para o elenco fixo. aceitarContra = aceita a contraproposta, se houver. */
export function contratarTalento(e: Estado, id: string, aceitarContra = false): { erro?: string; contra?: number; msg?: string } {
  const eu = jogadorDe(e);
  const t = porId(id);
  if (!t) return { erro: 'Talento não encontrado.' };
  eu.contratados = eu.contratados || [];
  if (eu.contratados.some((k) => k.talento === id)) return { erro: `${t.nome} já é do seu elenco.` };
  if (eu.contratados.length >= MAX_ELENCO) return { erro: `O elenco fixo tem no máximo ${MAX_ELENCO} pessoas.` };
  const r = respostaTalento(t, eu.prestigio);
  let cache = t.cache;
  if (r.contra) {
    if (!aceitarContra) return { contra: r.contra, msg: r.motivo };
    cache = r.contra;
  } else if (!r.aceita) return { erro: r.motivo };
  const salario = salarioDe(cache);
  if (eu.caixa < salario) return { erro: `Caixa insuficiente: a primeira semana custa ${dinheiro(salario)}.` };
  lancar(eu, 'producao', -salario); // primeira semana adiantada
  eu.contratados.push({ talento: id, salario, desde: e.dia });
  noticiar(e, `${t.nome} assinou com a ${eu.nome}! Salário de ${dinheiro(salario)} por semana.`, 'bom');
  return { msg: `${t.nome} contratado(a)!` };
}

export function demitirTalento(e: Estado, id: string): string | null {
  const eu = jogadorDe(e);
  const k = eu.contratados?.find((x) => x.talento === id);
  if (!k) return 'Talento não está no elenco.';
  const multa = k.salario * 2;
  lancar(eu, 'multas', -multa);
  eu.contratados = eu.contratados!.filter((x) => x.talento !== id);
  noticiar(e, `${porId(id)?.nome} deixou a ${eu.nome}. Rescisão de ${dinheiro(multa)}.`, 'info');
  return null;
}

// ---------- estúdio próprio ----------
export function criarNoEstudio(e: Estado, genero: GeneroId) {
  const p = novaProducao(novoId(e, 'est'), genero);
  e.estudio = [...(e.estudio || []), p];
  return p.id;
}

export function salvarNoEstudio(e: Estado, p: Producao): string | null {
  const lista = e.estudio || [];
  const i = lista.findIndex((x) => x.id === p.id);
  if (i < 0) return 'Produção não encontrada.';
  if (lista[i].status !== 'rascunho') return 'Só dá para editar rascunhos.';
  lista[i] = p;
  return null;
}

export function excluirDoEstudio(e: Estado, id: string): string | null {
  const p = e.estudio?.find((x) => x.id === id);
  if (!p) return 'Produção não encontrada.';
  if (p.status === 'vendida') return 'Produções lançadas não podem ser apagadas.';
  e.estudio = e.estudio!.filter((x) => x.id !== id);
  return null;
}

export function pilotoNoEstudio(e: Estado, id: string): string | null {
  const p = e.estudio?.find((x) => x.id === id);
  const eu = jogadorDe(e);
  if (!p) return 'Produção não encontrada.';
  if (p.status !== 'rascunho') return 'O piloto já foi produzido.';
  if (!p.titulo.trim()) return 'Dê um título à produção.';
  if (!p.roteiro.trim()) return 'Escreva ou encomende o roteiro do piloto.';
  if (!p.personagens.some((c) => c.atorId) && GENEROS[p.genero].formato !== 'casa') return 'Contrate pelo menos um ator.';
  if (!p.diretorId) return 'Contrate um diretor.';
  const custo = custoEpisodio(p);
  if (eu.caixa < custo) return `Caixa insuficiente: o piloto custa ${dinheiro(custo)}.`;
  lancar(eu, 'producao', -custo);
  p.custoEpisodio = custo;
  p.qualidade = Math.min(98, avaliar(p).qualidade + efeito(e, eu, 'qualidadeEstudio'));
  p.status = 'piloto';
  noticiar(e, `Piloto de "${p.titulo}" pronto no estúdio da ${eu.nome}! Nota técnica ${p.qualidade}.`, 'bom');
  return null;
}

/** Lança a produção na emissora: vira programa do acervo. Séries/filmes pagam os episódios que faltam; programas da casa pagam por exibição. */
export function lancarNaEmissora(e: Estado, id: string): string | null {
  const p = e.estudio?.find((x) => x.id === id);
  const eu = jogadorDe(e);
  if (!p) return 'Produção não encontrada.';
  if (p.status !== 'piloto') return 'Produza o piloto primeiro.';
  const g = GENEROS[p.genero];
  const custo = p.custoEpisodio || custoEpisodio(p);
  const resto = g.formato === 'casa' ? 0 : custo * Math.max(0, p.episodios - 1);
  if (eu.caixa < resto) return `Caixa insuficiente: faltam ${dinheiro(resto)} para produzir os outros episódios.`;
  if (resto) lancar(eu, 'producao', -resto);
  const prog: Programa = {
    id: novoId(e, 'po'), titulo: p.titulo, genero: p.genero, formato: g.formato, qualidade: p.qualidade || 40,
    ano: new Date(e.dia * 86_400_000).getUTCFullYear(), duracao: p.duracao,
    episodios: g.formato === 'casa' ? 0 : p.episodios, exibicoes: g.formato === 'casa' ? -1 : p.episodios * 3,
    classificacao: p.classificacao, preco: g.formato === 'casa' ? custo : 0, producaoId: p.id,
    tech: techDaEmissora(e),
  };
  e.programas[prog.id] = prog;
  eu.acervo.push({ programaId: prog.id, restantes: prog.exibicoes, episodio: 1, frescor: 1, exibidos: 0 });
  p.status = 'vendida';
  p.comprador = eu.nome;
  p.programaId = prog.id;
  noticiar(e, `"${p.titulo}", produção original da ${eu.nome}, entrou no acervo. Coloque na grade!`, 'bom');
  return null;
}

// ---------- licenciamento dos seus programas para outras emissoras ----------
const mil = (v: number) => Math.round(v / 1000) * 1000;

export interface PropostaLicenca { canal: string; canalNome: string; cor: string; taxa: number; royalty: number; exibicoes: number }

/** Propostas das outras emissoras para licenciar um programa original seu (séries e filmes). */
export function propostasLicenca(e: Estado, programaId: string): { erro?: string; propostas: PropostaLicenca[] } {
  const p = e.programas[programaId];
  if (!p) return { erro: 'Programa não encontrado.', propostas: [] };
  const f = fator(e);
  const propostas = e.canais
    .filter((c) => !c.jogador && !c.remoto && c.noAr && !c.acervo.some((i) => i.programaId === programaId))
    .map((c, k) => {
      // cada emissora valoriza de um jeito (prestígio dela e gosto da semana)
      const gosto = 0.8 + (((e.dia + k * 7 + programaId.length) % 9) / 20) + c.prestigio / 250;
      const exibicoes = p.formato === 'filme' ? 3 : p.formato === 'casa' ? 20 : p.episodios;
      return {
        canal: c.id, canalNome: c.nome, cor: c.cor, exibicoes,
        taxa: mil(p.qualidade * p.qualidade * 60 * f * gosto * (p.formato === 'filme' ? 1 : 0.5 + exibicoes / 40)),
        royalty: Math.max(1000, mil(p.qualidade * 260 * f * gosto * (p.formato === 'filme' ? 3 : p.formato === 'casa' ? 0.6 : 1))),
      };
    })
    .filter(() => p.qualidade >= 35);
  if (!propostas.length) return { erro: p.qualidade < 35 ? 'As emissoras acharam o programa fraco (qualidade abaixo de 35).' : 'Todas as emissoras já licenciaram esse programa.', propostas: [] };
  return { propostas };
}

/** Fecha a licença: a emissora paga a taxa (mínimo garantido) agora e o royalty a cada exibição. */
export function licenciarPara(e: Estado, programaId: string, canalId: string): string | null {
  const { propostas, erro } = propostasLicenca(e, programaId);
  const k = propostas.find((x) => x.canal === canalId);
  if (!k) return erro || 'Proposta não encontrada.';
  const eu = jogadorDe(e);
  const c = e.canais.find((x) => x.id === canalId)!;
  const p = e.programas[programaId];
  lancar(c, 'licencas', -k.taxa);
  lancar(eu, 'licencas', k.taxa);
  // formato licenciado (programa da casa): a emissora que licencia escolhe o próprio apresentador e o tipo de conteúdo
  const extra = p.formato === 'casa'
    ? { apresentador: `apresentador-${(programaId.length * 31 + c.id.length * 7 + e.dia) % 200}`, tom: (['familia', 'popular', 'jovem', 'premium'] as const)[(e.dia + c.prestigio) % 4] }
    : {};
  c.acervo.push({ programaId, restantes: k.exibicoes, episodio: 1, frescor: 1, exibidos: 0, royalty: k.royalty, royaltyPara: eu.id, ...extra });
  const lic: Licenca = { id: `lic${++e.seq}`, programaId, canal: c.id, canalNome: c.nome, taxa: k.taxa, royalty: k.royalty, exibicoes: k.exibicoes, feitas: 0, recebido: 0, dia: e.dia };
  e.licencas = [lic, ...(e.licencas || [])].slice(0, 40);
  montarGradeAuto(e, c, false);
  noticiar(e, `"${p.titulo}" licenciado para a ${c.nome}: ${dinheiro(k.taxa)} agora e ${dinheiro(k.royalty)} de royalty por exibição.`, 'bom');
  return null;
}

/** Tecnologia de imagem que o laboratório da emissora já domina. */
export function techDaEmissora(e: Estado): 'SD' | 'HD' | '4K' | '8K' {
  const f = e.pesquisa?.feitas || [];
  return f.includes('cam_8k') ? '8K' : f.includes('cam_4k') ? '4K' : f.includes('cam_hd') ? 'HD' : 'SD';
}
