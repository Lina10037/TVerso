// Plantão: acontecimentos importantes que viram notícia. A tela de alerta aparece, e a emissora decide
// se manda uma equipe de jornalismo. Quem chega primeiro dá o furo; a matéria vira exclusiva no telejornal.
import { REGIOES } from './dados';
import type { Publico } from './tipos';

export interface Plantao {
  id: string;
  titulo: string;
  emoji: string;
  editoria: string;
  gravidade: 1 | 2 | 3;
  criado: number; // minuto absoluto (dia × 1440 + minuto)
  expira: number;
  rival: number; // minuto em que a equipe rival chega
  equipe?: { tipo: TipoEquipe; chega: number };
}
export type TipoEquipe = 'reporter' | 'completa' | 'helicoptero';
export const EQUIPES: Record<TipoEquipe, { nome: string; emoji: string; custo: number; minutos: number; qualidade: number; requer?: string }> = {
  reporter: { nome: 'Repórter + cinegrafista', emoji: '🎤', custo: 40_000, minutos: 45, qualidade: 55 },
  completa: { nome: 'Equipe completa (unidade móvel)', emoji: '🚐', custo: 120_000, minutos: 30, qualidade: 75 },
  helicoptero: { nome: 'Helicóptero ao vivo', emoji: '🚁', custo: 350_000, minutos: 12, qualidade: 92, requer: 'jor_heli' },
};

export interface MateriaExclusiva {
  id: string; // começa com "x"
  titulo: string;
  emoji: string;
  editoria: string;
  dia: number;
  qualidade: number;
  exclusiva: boolean; // chegou antes da concorrência
  polemica: boolean; // pode render processo se ficar no ar
  interesse: Publico;
  /** foto enviada pela sua redação (data URL pequena) */
  foto?: string;
}

const MODELOS: { emoji: string; editoria: string; gravidade: 1 | 2 | 3; textos: string[]; interesse: Publico }[] = [
  { emoji: '🔥', editoria: 'Cidade', gravidade: 3, textos: ['Incêndio de grandes proporções atinge prédio no {bairro}', 'Fogo em galpão assusta moradores do {bairro}'], interesse: [0.3, 0.9, 1.3, 1.3] },
  { emoji: '🚨', editoria: 'Polícia', gravidade: 2, textos: ['Assalto com reféns em banco do {bairro}', 'Fuga de presos mobiliza a polícia em {cidade}'], interesse: [0.1, 1, 1.3, 1.2] },
  { emoji: '🌊', editoria: 'Clima', gravidade: 3, textos: ['Temporal alaga avenidas e deixa carros ilhados em {cidade}', 'Deslizamento de terra atinge casas no {bairro}'], interesse: [0.3, 0.8, 1.3, 1.4] },
  { emoji: '🏛️', editoria: 'Política', gravidade: 2, textos: ['Prefeito de {cidade} é alvo de operação da Polícia Federal', 'Votação surpresa na Câmara agita {cidade}'], interesse: [0, 0.6, 1.3, 1.2] },
  { emoji: '⚽', editoria: 'Esporte', gravidade: 1, textos: ['Craque do {time} chega à cidade e para o aeroporto', 'Briga de torcidas antes do clássico em {cidade}'], interesse: [0.5, 1.4, 1.1, 0.7] },
  { emoji: '⭐', editoria: 'Celebridades', gravidade: 1, textos: ['{famoso} é flagrado(a) em restaurante do {bairro}', 'Casamento secreto de {famoso} acontece agora em {cidade}'], interesse: [0.3, 1.4, 0.8, 0.9] },
  { emoji: '🚧', editoria: 'Trânsito', gravidade: 2, textos: ['Engavetamento com {n} carros fecha a {rua}', 'Viaduto interditado após rachadura na {rua}'], interesse: [0, 0.6, 1.3, 1] },
  { emoji: '🐆', editoria: 'Bichos', gravidade: 1, textos: ['Onça foge do zoológico e é vista no {bairro}', 'Baleia encalha na praia de {cidade}'], interesse: [1.3, 1, 1, 1.1] },
  { emoji: '💥', editoria: 'Cidade', gravidade: 3, textos: ['Explosão em fábrica é ouvida em toda {cidade}', 'Queda de energia deixa {cidade} no escuro'], interesse: [0.2, 0.9, 1.3, 1.3] },
];
const BAIRROS = ['Centro', 'Vila Nova', 'Jardim América', 'Boa Vista', 'Santa Luzia', 'Bela Vista', 'Porto', 'Alto da Serra'];
const TIMES = ['Atlético Estrela', 'Esporte Clube Litoral', 'União Serrana', 'Real Capital'];
const FAMOSOS = ['Bia Montenegro', 'Rafa Calixto', 'Duda Vasconcelos', 'Léo Aragão', 'Nina Prado'];
const RUAS = ['Avenida Central', 'Marginal', 'Avenida Beira-Mar', 'Rua Direita'];
const s = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

/** Sorteia um novo acontecimento. */
export function novoPlantao(id: string, agora: number, regiao: string): Plantao {
  const m = s(MODELOS);
  const cidade = REGIOES.find((r) => r.id === regiao)?.nome || 'Rio de Janeiro';
  const titulo = s(m.textos).replace('{bairro}', s(BAIRROS)).replace('{cidade}', cidade).replace('{time}', s(TIMES)).replace('{famoso}', s(FAMOSOS)).replace('{rua}', s(RUAS)).replace('{n}', String(5 + Math.floor(Math.random() * 30)));
  return { id, titulo, emoji: m.emoji, editoria: m.editoria, gravidade: m.gravidade, criado: agora, expira: agora + 60, rival: agora + 20 + Math.floor(Math.random() * 50) };
}

/** Interesse do público pela editoria do plantão. */
export const interesseDe = (editoria: string): Publico => MODELOS.find((m) => m.editoria === editoria)?.interesse || [0.3, 0.9, 1.2, 1.1];
