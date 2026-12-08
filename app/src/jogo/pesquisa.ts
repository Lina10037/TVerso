// Laboratório de pesquisa: árvore de tecnologia da emissora (estilo "tycoon").
// Pesquisadores geram pontos a cada hora; cada tecnologia custa dinheiro para começar e pontos para terminar.
import { dinheiro } from './dados';
import type { Canal, Estado } from './tipos';

export type Area = 'camera' | 'sinal' | 'nicho' | 'audio' | 'jornalismo' | 'comercial' | 'estudio' | 'laboratorio';
export interface Efeitos {
  audiencia?: number; // +% de atração em tudo
  qualidadeCasa?: number; // +pontos de qualidade nos programas da casa
  qualidadeEstudio?: number; // +pontos na nota das produções do estúdio
  cobertura?: number; // +cobertura do sinal aberto (uma vez, ao terminar)
  assinantes?: number; // +% de assinantes (uma vez, ao terminar)
  nicho?: number; // +atração com o público-alvo do canal
  comerciais?: number; // +% na receita dos anúncios
  jornalismo?: number; // equipes chegam mais rápido (−%)
  plantao?: number; // +atração durante o plantão
  custoProducao?: number; // −% no custo dos programas da casa
  pesquisa?: number; // +% na velocidade do laboratório
  esporte?: number; // +% em esporte e documentário
}
export interface Tecnologia { id: string; nome: string; emoji: string; area: Area; desc: string; custo: number; pontos: number; requer: string[]; efeito: Efeitos }

export const AREAS: Record<Area, { nome: string; emoji: string }> = {
  camera: { nome: 'Câmeras e imagem', emoji: '🎥' },
  sinal: { nome: 'Sinal e transmissão', emoji: '📡' },
  nicho: { nome: 'Pesquisa de público e nicho', emoji: '🎯' },
  audio: { nome: 'Áudio', emoji: '🎚️' },
  jornalismo: { nome: 'Jornalismo', emoji: '🚁' },
  comercial: { nome: 'Comercial', emoji: '💼' },
  estudio: { nome: 'Estúdio e pós-produção', emoji: '🎬' },
  laboratorio: { nome: 'Laboratório', emoji: '🔬' },
};

const T = (id: string, nome: string, emoji: string, area: Area, desc: string, custo: number, pontos: number, requer: string[], efeito: Efeitos): Tecnologia => ({ id, nome, emoji, area, desc, custo, pontos, requer, efeito });

export const TECNOLOGIAS: Tecnologia[] = [
  // câmeras
  T('cam_hd', 'Câmeras HD', '📹', 'camera', 'Imagem mais nítida nos programas da casa.', 400_000, 120, [], { qualidadeCasa: 3 }),
  T('cam_steadicam', 'Steadicam e gruas', '🎞️', 'camera', 'Movimentos de cinema nas produções do estúdio.', 700_000, 200, ['cam_hd'], { qualidadeEstudio: 4 }),
  T('cam_drone', 'Drones de filmagem', '🛸', 'camera', 'Imagens aéreas: esporte e documentário rendem mais.', 900_000, 240, ['cam_hd'], { esporte: 0.1 }),
  T('cam_4k', 'Câmeras 4K', '🖥️', 'camera', 'Qualidade de cinema em tudo que você produz.', 2_200_000, 480, ['cam_steadicam'], { qualidadeCasa: 4, qualidadeEstudio: 4 }),
  T('cam_8k', 'Câmeras 8K HDR', '🌈', 'camera', 'O topo da imagem. Prestígio técnico.', 5_000_000, 900, ['cam_4k'], { qualidadeCasa: 4, qualidadeEstudio: 5, audiencia: 0.02 }),
  // sinal
  T('sin_digital', 'Sinal digital', '📶', 'sinal', 'Mais casas pegam bem o seu canal aberto.', 800_000, 180, [], { cobertura: 0.06, audiencia: 0.01 }),
  T('sin_repetidora', 'Torres repetidoras', '🗼', 'sinal', 'Chega nas regiões de sombra da cidade.', 1_500_000, 320, ['sin_digital'], { cobertura: 0.08 }),
  T('sin_hd', 'Transmissão em HD', '📺', 'sinal', 'Imagem HD no ar: o público prefere.', 1_800_000, 380, ['sin_digital'], { audiencia: 0.03, assinantes: 0.05 }),
  T('sin_satelite', 'Satélite próprio', '🛰️', 'sinal', 'Sinal estável e mais assinantes no cabo.', 4_500_000, 800, ['sin_repetidora', 'sin_hd'], { cobertura: 0.06, assinantes: 0.12 }),
  T('sin_app', 'App de TV ao vivo', '📱', 'sinal', 'O canal no celular: alcance extra entre jovens. Libera o direito de streaming/app nos contratos.', 3_000_000, 600, ['sin_hd'], { audiencia: 0.03, assinantes: 0.08 }),
  T('sin_multisinal', 'Multissinal (aberta + cabo)', '🔀', 'sinal', 'Transmite o mesmo canal na TV aberta e na TV a cabo. TV aberta pode entrar no pacote de uma operadora; TV a cabo pode abrir sinal aberto.', 2_500_000, 520, ['sin_digital', 'sin_hd'], {}),
  // nicho
  T('nic_ibope', 'Medição de audiência minuto a minuto', '📊', 'nicho', 'Você entende o que prende o público.', 500_000, 140, [], { audiencia: 0.015 }),
  T('nic_perfil', 'Perfil do telespectador', '🧩', 'nicho', 'Seu canal acerta em cheio o público-alvo.', 1_000_000, 260, ['nic_ibope'], { nicho: 0.12 }),
  T('nic_algoritmo', 'Algoritmo de grade', '🤖', 'nicho', 'Recomendações de horário mais precisas e público fiel.', 2_000_000, 450, ['nic_perfil'], { audiencia: 0.03, nicho: 0.08 }),
  T('nic_redes', 'Integração com redes sociais', '💬', 'nicho', 'O programa vira assunto nas redes.', 1_600_000, 360, ['nic_ibope'], { audiencia: 0.025 }),
  T('nic_social', 'Canal nas redes sociais', '🎬', 'nicho', 'Cortes dos seus programas nas redes: público jovem e renda de publicidade digital.', 2_200_000, 480, ['nic_redes'], { audiencia: 0.02, comerciais: 0.05 }),
  // áudio
  T('aud_estereo', 'Som estéreo', '🔈', 'audio', 'Som mais rico em casa.', 300_000, 100, [], { audiencia: 0.01 }),
  T('aud_surround', 'Som surround 5.1', '🔊', 'audio', 'Filmes e esportes com som de cinema.', 1_200_000, 280, ['aud_estereo'], { audiencia: 0.015, esporte: 0.05 }),
  T('aud_atmos', 'Áudio imersivo', '🎧', 'audio', 'Experiência premium para quem assiste.', 2_800_000, 560, ['aud_surround'], { audiencia: 0.02 }),
  // jornalismo
  T('jor_movel', 'Unidade móvel', '🚐', 'jornalismo', 'Equipes chegam mais rápido aos plantões.', 600_000, 160, [], { jornalismo: 0.25 }),
  T('jor_link', 'Link de satélite ao vivo', '📡', 'jornalismo', 'Entrada ao vivo de qualquer lugar: plantões rendem mais.', 1_400_000, 300, ['jor_movel'], { plantao: 0.2, jornalismo: 0.1 }),
  T('jor_heli', 'Helicóptero de reportagem', '🚁', 'jornalismo', 'Imagens aéreas em minutos: furos de reportagem.', 3_500_000, 650, ['jor_link'], { jornalismo: 0.35, plantao: 0.2 }),
  // comercial
  T('com_midia', 'Mídia kit e tabela de preços', '📑', 'comercial', 'Anunciantes pagam mais pelo seu espaço.', 400_000, 120, [], { comerciais: 0.05 }),
  T('com_segmentado', 'Anúncio segmentado', '🎯', 'comercial', 'Anúncio certo para o público certo.', 1_500_000, 340, ['com_midia', 'nic_ibope'], { comerciais: 0.1 }),
  T('com_licenciados', 'Loja de licenciados', '🧸', 'comercial', 'Bonecos, roupas e álbuns dos programas. Libera o direito de venda de produtos nos contratos.', 900_000, 220, ['com_midia'], { comerciais: 0.02 }),
  T('com_merchan', 'Merchandising integrado', '🛍️', 'comercial', 'Produtos dentro dos programas.', 2_500_000, 520, ['com_segmentado'], { comerciais: 0.1 }),
  // estúdio
  T('est_croma', 'Chroma key', '🟩', 'estudio', 'Cenários virtuais mais baratos.', 500_000, 140, [], { custoProducao: 0.08 }),
  T('est_virtual', 'Estúdio virtual', '🌐', 'estudio', 'Cenários de cinema em tempo real.', 2_400_000, 500, ['est_croma', 'cam_hd'], { custoProducao: 0.1, qualidadeCasa: 3 }),
  T('est_efeitos', 'Efeitos visuais digitais', '✨', 'estudio', 'Séries e filmes com efeitos de primeira.', 2_000_000, 460, ['est_croma'], { qualidadeEstudio: 5 }),
  T('est_ia', 'Pós-produção com IA', '🧠', 'estudio', 'Edição, legendas e cor automáticas.', 4_000_000, 780, ['est_efeitos', 'nic_algoritmo'], { custoProducao: 0.12, qualidadeEstudio: 3 }),
  // laboratório
  T('lab_rede', 'Rede de computadores', '🖧', 'laboratorio', 'Pesquisas andam mais rápido.', 600_000, 150, [], { pesquisa: 0.2 }),
  T('lab_parceria', 'Parceria com universidade', '🎓', 'laboratorio', 'Pesquisadores visitantes aceleram tudo.', 1_800_000, 400, ['lab_rede'], { pesquisa: 0.3 }),
];
export const TEC: Record<string, Tecnologia> = Object.fromEntries(TECNOLOGIAS.map((t) => [t.id, t]));

export const SALARIO_PESQUISADOR = 15_000; // por semana (× tamanho da região)
export const MAX_PESQUISADORES = (nivel: number) => 2 + nivel * 2;
export const custoNivelLab = (nivel: number) => 800_000 * nivel * nivel;

export function lab(e: Estado) {
  if (!e.pesquisa) e.pesquisa = { nivel: 1, pesquisadores: 1, feitas: [] };
  return e.pesquisa;
}

/** Soma dos efeitos das tecnologias concluídas (só a emissora do jogador pesquisa). */
export function efeito(e: Estado, c: Canal, chave: keyof Efeitos): number {
  if (!c.jogador || !e.pesquisa) return 0;
  let t = 0;
  for (const id of e.pesquisa.feitas) t += TEC[id]?.efeito[chave] || 0;
  return t;
}

export const disponivel = (e: Estado, t: Tecnologia) => t.requer.every((r) => e.pesquisa?.feitas.includes(r));
/** Pontos por hora do laboratório. */
export function pontosPorHora(e: Estado) {
  const l = e.pesquisa;
  if (!l) return 0;
  let bonus = 0;
  for (const id of l.feitas) bonus += TEC[id]?.efeito.pesquisa || 0;
  return l.pesquisadores * 4 * (1 + 0.25 * (l.nivel - 1)) * (1 + bonus);
}
