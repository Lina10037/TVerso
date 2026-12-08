// Reações ao vivo: o que a crítica e o público estão achando do que passa agora, e quantas pessoas assistem.
import { GENEROS } from './dados';
import { encaixe, itemNoMinuto, pautaDoTrecho } from './motor';
import { GENEROS as G2, TONS, techDe } from './dados';
import { roteiroDe } from './roteiro';
import { avaliar } from './producao';
import type { Linha } from './roteiro';
import type { Canal, Estado } from './tipos';

export const HUMORES = ['😍', '👍', '😐', '👎', '😴'] as const;

const CRITICOS = [
  { nome: 'Lúcia Penna', veiculo: 'Folha da Tela', avatar: '👩‍💼' },
  { nome: 'Otávio Reis', veiculo: 'Revista Antena', avatar: '🧔' },
  { nome: 'Mari Crítica', veiculo: 'blog', avatar: '👩‍🦰' },
  { nome: 'Zeca Controle', veiculo: 'podcast Zapping', avatar: '🎧' },
  { nome: 'Dona Cida', veiculo: 'telespectadora', avatar: '👵' },
  { nome: 'Gui Maratona', veiculo: 'canal de reviews', avatar: '🧑‍💻' },
];
const FRASES: Record<'otimo' | 'bom' | 'medio' | 'ruim', string[]> = {
  otimo: ['Que obra! Não consigo parar de assistir 😍', 'Isso é televisão de verdade 👏👏', 'Roteiro afiado e elenco impecável ✨', 'Melhor coisa da TV agora, sem discussão 🏆', 'Arrepiei aqui 🥹'],
  bom: ['Bem feito, vale a pena ficar 👍', 'Divertido e redondinho 🙂', 'Tem seus momentos, gostei 👌', 'Horário certo, programa certo 📺'],
  medio: ['Morno... dá pra ver, mas nada demais 😐', 'Já vi melhor nesse horário 🤷', 'Começou bem, mas cansou 😶', 'Assistindo só porque tá ligado 🙃'],
  ruim: ['Fraquinho, vou trocar de canal 👎', 'Que sono 😴', 'Quem escolheu isso pra esse horário? 🤦', 'Reprise de novo? Ninguém merece 🙄', 'O controle remoto agradece 🔁'],
};

function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface Reacao { nota: number; humores: number[]; critica: { autor: string; veiculo: string; avatar: string; frase: string } | null }

/** Reação do público e da crítica ao que o canal exibe agora (muda a cada 10 minutos). */
export function reacaoAoVivo(e: Estado, c: Canal, dia: number, minuto: number): Reacao | null {
  if (!c.noAr) return null;
  const pos = itemNoMinuto(e, c, dia, minuto);
  if (!pos?.p || !pos.item) {
    return { nota: 25, humores: [2, 8, 30, 35, 25], critica: null };
  }
  const h = Math.floor(minuto / 60);
  const pauta = pautaDoTrecho(e, c, dia, pos.tr.hora)?.fator ?? 1;
  const intervalo = pos.it.tipo === 'intervalo';
  const tech = techDe(pos.p);
  let nota = pos.p.qualidade * 0.55 + (encaixe(e, c, pos.p, pos.item, h) / 5) * 35 + (pauta - 1) * 60 + pos.item.frescor * 10 + { SD: -6, HD: 0, '4K': 4, '8K': 7 }[tech];
  if (intervalo) nota -= 25;
  nota = Math.max(0, Math.min(100, nota));
  // distribuição dos emojis do público pela nota
  const pesos = [Math.max(0, nota - 60) * 2, 30 - Math.abs(nota - 65) * 0.6, 30 - Math.abs(nota - 45) * 0.6, Math.max(0, 50 - nota), Math.max(0, 40 - nota) * 1.2].map((x) => Math.max(1, x));
  const soma = pesos.reduce((a, b) => a + b, 0);
  const humores = pesos.map((x) => Math.round((x / soma) * 100));
  const faixa = nota >= 75 ? 'otimo' : nota >= 58 ? 'bom' : nota >= 40 ? 'medio' : 'ruim';
  const s = semente(`${c.id}:${pos.p.id}:${dia}:${minuto}`);
  const quem = CRITICOS[s % CRITICOS.length];
  const g = GENEROS[pos.p.genero];
  let frase = FRASES[faixa][(s >>> 4) % FRASES[faixa].length];
  const bom = nota >= 58;
  const aspecto = (s >>> 7) % 5;
  if (intervalo) frase = ['Intervalo longo demais ⏳', 'Esse comercial de novo? 🙄', 'Hora de pegar um café ☕'][s % 3];
  else if (aspecto === 1) {
    // a crítica lê o roteiro
    const prod = pos.p.producaoId ? [...(e.producoes || []), ...(e.estudio || [])].find((x) => x.id === pos.p!.producaoId) : undefined;
    const pts = prod ? avaliar(prod).partes.find((x) => x.nome === 'Roteiro') : null;
    const fala = roteiroDe(e, pos.p, pos.tr.ep ?? pos.item.episodio).filter((l) => l.tipo === 'fala')[(s >>> 3) % 5];
    const roteiroBom = pts ? pts.pontos / pts.max >= 0.55 : bom;
    frase = fala
      ? roteiroBom ? `Que diálogo! "${fala.texto}" ✍️👏` : `Diálogo previsível: "${fala.texto}" 🥱`
      : roteiroBom ? 'Roteiro bem amarrado ✍️' : 'O roteiro se perde no meio 😕';
  } else if (aspecto === 2 && pos.item.tom) {
    const t = TONS[pos.item.tom];
    frase = bom ? `O tom ${t.nome.toLowerCase()} ${t.emoji} combinou com quem está vendo agora.` : `Tom ${t.nome.toLowerCase()} ${t.emoji} nesse horário? Não conversa com o público.`;
  } else if (aspecto === 3) {
    // a tecnologia da produção pesa na reputação
    frase = { SD: `"${pos.p.titulo}" em SD, imagem com cara de antiga 📼`, HD: `Produção em HD, correta 🎥`, '4K': `Produção em 4K impressiona 🎥✨`, '8K': `Produção em 8K, padrão de cinema 🤩` }[tech];
    if (c.jogador && e.pesquisa?.feitas.includes('aud_surround') && (s & 1)) frase = 'Som surround caprichado 🔊';
  } else if ((s >>> 9) % 3 === 0) frase = `${g.emoji} "${pos.p.titulo}": ${frase}`;
  return { nota: Math.round(nota), humores, critica: { autor: quem.nome, veiculo: quem.veiculo, avatar: quem.avatar, frase } };
}

/** Pessoas assistindo agora (pontos → milhões de espectadores). */
export const espectadores = (e: Estado, pontos: number) => (pontos / 100) * e.pop * 1_000_000;
export function pessoasTexto(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`;
  if (n >= 1000) return `${Math.round(n / 1000).toLocaleString('pt-BR')} mil`;
  return String(Math.round(n));
}
export const humorPrincipal = (r: Reacao | null) => (r ? HUMORES[r.humores.indexOf(Math.max(...r.humores))] : '📴');

// ---------- comentários dos telespectadores (um por segundo) ----------
const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elaine', 'Fábio', 'Gabi', 'Heitor', 'Isa', 'João', 'Kátia', 'Léo', 'Marta', 'Nando', 'Olga', 'Paulo', 'Rafa', 'Sônia', 'Tati', 'Vini', 'Wesley', 'Yara', 'Zeca', 'Bia', 'Cadu', 'Duda', 'Lu', 'Mel', 'Téo', 'Vó Nena'];
const AVATARES = ['👩', '🧑', '👨', '👧', '🧔', '👵', '👴', '🧒', '👩‍🦱', '👨‍🦰', '🧑‍🎤', '👩‍💻'];
export interface Comentario { id: string; nome: string; avatar: string; texto: string }

/** Comentário do segundo `seg` (absoluto, em segundos) sobre o que passa agora no canal. */
export function comentarioDoSegundo(e: Estado, c: Canal, dia: number, minuto: number, seg: number, linha?: Linha | null, manchete?: string | null, anuncio?: { anunciante: string; produto: string; atencao: number; programa?: string } | null): Comentario | null {
  const r = reacaoAoVivo(e, c, dia, minuto);
  if (!r) return null;
  const pos = itemNoMinuto(e, c, dia, minuto);
  const s = semente(`${c.id}:${seg}`);
  const nome = `${NOMES[s % NOMES.length]}${(s >>> 5) % 3 === 0 ? `_${(s >>> 8) % 99}` : ` ${String.fromCharCode(65 + ((s >>> 11) % 26))}.`}`;
  const avatar = AVATARES[(s >>> 3) % AVATARES.length];
  const bom = ((s >>> 13) % 100) < r.nota;
  const p = pos?.p;
  const g = p ? G2[p.genero] : null;
  let opcoes: string[];
  if (!p) opcoes = ['Cadê a programação? 📼', 'Tela parada…', 'Vou mudar de canal 🔁'];
  else if (pos?.it.tipo === 'intervalo' && anuncio) {
    const gosta = ((s >>> 13) % 100) < anuncio.atencao * 70;
    const prod = anuncio.programa ? e.programas[anuncio.programa]?.titulo : null;
    opcoes = prod
      ? (gosta ? [`Vou assistir ${prod}! 📺`, `${prod} hoje? Já anotei ⏰`, 'Esse eu não perco!'] : [`${prod}? Passo 😴`, 'Chamada de novo…'])
      : (gosta ? [`Quero esse ${anuncio.produto.toLowerCase()}! 😍`, `Comprei! 🛒 ${anuncio.anunciante} 👏`, 'Que comercial bonito ✨', `${anuncio.anunciante} sempre acerta`] : ['Comercial chato 🙄', `${anuncio.produto}? Caro demais 💸`, 'Vou pegar um café ☕', 'Mudando de canal 🔁']);
  } else if (pos?.it.tipo === 'intervalo') opcoes = ['Comercial de novo 🙄', 'Vou ao banheiro rapidinho 🚽', 'Esse comercial é bom kkk', `Volta logo ${p.titulo}!`];
  else if (manchete) {
    const curta = manchete.replace(/^(URGENTE: |⭐ EXCLUSIVO: |🎥 )/, '').split(' ').slice(0, 6).join(' ');
    opcoes = bom ? [`Meu Deus, ${curta}… 😱`, 'Ótima reportagem 👏', `Isso é sério? ${curta} 😳`, 'Essa emissora tá sempre na frente 📡'] : ['Notícia velha… 😴', 'Só notícia ruim hoje 😞', `${curta}? E daí? 🙄`];
  } else if (linha?.tipo === 'fala' && linha.quem) {
    const quem = linha.quem.charAt(0) + linha.quem.slice(1).toLowerCase();
    opcoes = bom
      ? [`${quem} arrasou nessa 😍`, `"${linha.texto.slice(0, 40)}" 😂😂`, `${quem} tá certo(a)!`, `Arrepiei com ${quem} 🥹`, `${p.titulo} é muito bom!`]
      : [`${quem} de novo com esse papo 🙄`, `Que fala estranha "${linha.texto.slice(0, 30)}" 😬`, `${p.titulo} tá arrastado 😴`];
  } else if (linha?.tipo === 'cena') {
    opcoes = bom ? ['Que cenário lindo 😍', 'Essa fotografia! 🎥', 'Agora vai!'] : ['Cenário de papelão kkk', 'Parece gravado no quintal 😅'];
  } else {
    opcoes = bom
      ? [`Amo ${p.titulo}! ${g?.emoji || ''}`, 'Melhor horário da TV 📺', `Quem mais assistindo ${p.titulo}? 🙋`, 'Família toda na sala 🛋️']
      : [`De novo ${p.titulo}? 😴`, `${g?.nome || 'Isso'} nesse horário não dá`, 'Vou ver o outro canal 🔁', 'Que sono…'];
  }
  return { id: `${seg}`, nome, avatar, texto: opcoes[(s >>> 17) % opcoes.length] };
}
