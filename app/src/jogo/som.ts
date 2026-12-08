/**
 * Sons do TVerso, todos sintetizados com Web Audio (sem arquivos):
 * - música de fundo em loop (liga/desliga e volume próprios);
 * - ambiente de cada gênero na TV (ação: tiros e correria; terror: coração e rangidos; ...);
 * - chiado ao trocar de canal; vinheta no intervalo.
 * O navegador só libera o áudio depois de um toque do jogador: `destravar()` cuida disso.
 */
import type { GeneroId } from './tipos';

export type Ambiente = GeneroId | 'intervalo' | 'local' | 'nada';

const CHAVE = 'tverso.som';
interface Prefs { musica: boolean; efeitos: boolean; volMusica: number; volEfeitos: number }
const PADRAO: Prefs = { musica: true, efeitos: true, volMusica: 0.35, volEfeitos: 0.6 };

function lerPrefs(): Prefs {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { ...PADRAO }; }
}

let prefs: Prefs = typeof localStorage === 'undefined' ? { ...PADRAO } : lerPrefs();
let ctx: AudioContext | null = null;
let saidaMusica: GainNode | null = null;
let saidaEfeitos: GainNode | null = null;
let ruido: AudioBuffer | null = null;
let volTV = 0.6; // volume do controle remoto (0–1)
const ouvintes = new Set<() => void>();

function avisar() { ouvintes.forEach((f) => f()); }
export function ouvirSom(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
export function prefsSom(): Prefs { return prefs; }
export function mudarSom(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p };
  try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch { /* sem storage */ }
  aplicarVolumes();
  if (prefs.musica) iniciarMusica(); else pararMusica();
  if (!prefs.efeitos) pararAmbiente();
  else if (ambienteAtual !== 'nada') { const a = ambienteAtual; ambienteAtual = 'nada'; tocarAmbiente(a); }
  avisar();
}
export function volumeDaTV(v: number) { volTV = Math.max(0, Math.min(1, v)); aplicarVolumes(); }

function aplicarVolumes() {
  if (!ctx || !saidaMusica || !saidaEfeitos) return;
  const t = ctx.currentTime;
  saidaMusica.gain.setTargetAtTime(prefs.musica ? prefs.volMusica * (ambienteAtual !== 'nada' ? 0.35 : 1) : 0, t, 0.3);
  saidaEfeitos.gain.setTargetAtTime(prefs.efeitos ? prefs.volEfeitos * volTV : 0, t, 0.05);
}

/** Cria o contexto de áudio no primeiro toque do jogador. */
export function destravar() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    saidaMusica = ctx.createGain(); saidaMusica.gain.value = 0; saidaMusica.connect(comp);
    saidaEfeitos = ctx.createGain(); saidaEfeitos.gain.value = 0; saidaEfeitos.connect(comp);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    aplicarVolumes();
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend(); else void ctx.resume();
    });
  }
  if (ctx.state === 'suspended') void ctx.resume();
  if (prefs.musica) iniciarMusica();
}

// ---------- blocos básicos ----------
const freq = (nota: number) => 440 * Math.pow(2, (nota - 69) / 12);

function tom(destino: AudioNode, quando: number, f: number, dur: number, opc: { tipo?: OscillatorType; vol?: number; ataque?: number; ate?: number; filtro?: number } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opc.tipo || 'sine';
  o.frequency.setValueAtTime(f, quando);
  if (opc.ate) o.frequency.exponentialRampToValueAtTime(opc.ate, quando + dur);
  const v = opc.vol ?? 0.2;
  const at = opc.ataque ?? 0.01;
  g.gain.setValueAtTime(0.0001, quando);
  g.gain.exponentialRampToValueAtTime(v, quando + at);
  g.gain.exponentialRampToValueAtTime(0.0001, quando + dur);
  let no: AudioNode = o;
  if (opc.filtro) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = opc.filtro; o.connect(fl); no = fl; }
  no.connect(g); g.connect(destino);
  o.start(quando); o.stop(quando + dur + 0.05);
}

function chiar(destino: AudioNode, quando: number, dur: number, opc: { vol?: number; tipo?: BiquadFilterType; f?: number; q?: number; ataque?: number; fAte?: number } = {}) {
  if (!ctx || !ruido) return;
  const s = ctx.createBufferSource();
  s.buffer = ruido;
  s.loop = true;
  const fl = ctx.createBiquadFilter();
  fl.type = opc.tipo || 'lowpass';
  fl.frequency.setValueAtTime(opc.f ?? 2000, quando);
  if (opc.fAte) fl.frequency.exponentialRampToValueAtTime(opc.fAte, quando + dur);
  fl.Q.value = opc.q ?? 0.7;
  const g = ctx.createGain();
  const v = opc.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, quando);
  g.gain.exponentialRampToValueAtTime(v, quando + (opc.ataque ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, quando + dur);
  s.connect(fl); fl.connect(g); g.connect(destino);
  s.start(quando, Math.random()); s.stop(quando + dur + 0.05);
}

// ---------- efeitos ----------
type Efeito = (d: AudioNode, t: number) => void;
const r = (a: number, b: number) => a + Math.random() * (b - a);

const E: Record<string, Efeito> = {
  tiro: (d, t) => { chiar(d, t, 0.25, { vol: 0.9, f: 3000, fAte: 300 }); tom(d, t, 140, 0.18, { tipo: 'square', vol: 0.4, ate: 40 }); },
  rajada: (d, t) => { for (let i = 0; i < 5; i++) E.tiro(d, t + i * 0.09); },
  explosao: (d, t) => { chiar(d, t, 1.6, { vol: 1, f: 900, fAte: 60, ataque: 0.01 }); tom(d, t, 70, 1.2, { vol: 0.6, ate: 25 }); },
  passos: (d, t) => { for (let i = 0; i < 8; i++) chiar(d, t + i * 0.16, 0.06, { vol: 0.35, tipo: 'bandpass', f: r(500, 800), q: 2 }); },
  sirene: (d, t) => { if (!ctx) return; const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'triangle'; for (let i = 0; i < 4; i++) { o.frequency.setValueAtTime(650, t + i * 0.6); o.frequency.linearRampToValueAtTime(950, t + i * 0.6 + 0.3); o.frequency.linearRampToValueAtTime(650, t + i * 0.6 + 0.6); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4); o.connect(g); g.connect(d); o.start(t); o.stop(t + 2.5); },
  coracao: (d, t) => { for (let i = 0; i < 3; i++) { tom(d, t + i * 0.8, 55, 0.15, { vol: 0.7 }); tom(d, t + i * 0.8 + 0.18, 50, 0.15, { vol: 0.5 }); } },
  rangido: (d, t) => tom(d, t, r(180, 260), 1.1, { tipo: 'sawtooth', vol: 0.06, ate: r(120, 160), filtro: 900, ataque: 0.2 }),
  drone: (d, t) => { tom(d, t, 49, 4, { tipo: 'sawtooth', vol: 0.08, filtro: 200, ataque: 1 }); tom(d, t, 51.9, 4, { tipo: 'sawtooth', vol: 0.06, filtro: 220, ataque: 1 }); },
  risada: (d, t) => { for (let i = 0; i < 7; i++) chiar(d, t + i * 0.13 + r(0, 0.04), 0.11, { vol: 0.25, tipo: 'bandpass', f: r(700, 1100), q: 4 }); },
  aplausos: (d, t) => { for (let i = 0; i < 40; i++) chiar(d, t + r(0, 1.8), 0.04, { vol: r(0.1, 0.3), tipo: 'bandpass', f: r(1500, 3500), q: 1.5 }); },
  torcida: (d, t) => chiar(d, t, 2.5, { vol: 0.35, tipo: 'bandpass', f: 900, q: 0.6, ataque: 0.8 }),
  apito: (d, t) => { tom(d, t, 2800, 0.25, { vol: 0.12 }); tom(d, t + 0.32, 2800, 0.6, { vol: 0.12 }); },
  cordas: (d, t) => [57, 60, 64].forEach((n) => tom(d, t, freq(n), 3.5, { tipo: 'sawtooth', vol: 0.05, filtro: 1200, ataque: 1.2 })),
  cordasTristes: (d, t) => [57, 60, 64, 69].forEach((n, i) => tom(d, t + i * 0.1, freq(n - 3), 3.8, { tipo: 'sawtooth', vol: 0.04, filtro: 900, ataque: 1.4 })),
  vinhetaJornal: (d, t) => [72, 76, 79, 84].forEach((n, i) => tom(d, t + i * 0.12, freq(n), 0.5, { tipo: 'square', vol: 0.06, filtro: 3000 })),
  teclado: (d, t) => { for (let i = 0; i < 10; i++) chiar(d, t + i * r(0.08, 0.15), 0.02, { vol: 0.25, tipo: 'highpass', f: 3000 }); },
  xilofone: (d, t) => { const esc = [72, 74, 76, 79, 81, 84]; for (let i = 0; i < 6; i++) tom(d, t + i * 0.18, freq(esc[Math.floor(Math.random() * esc.length)]), 0.3, { vol: 0.15 }); },
  boing: (d, t) => tom(d, t, 200, 0.4, { tipo: 'triangle', vol: 0.15, ate: 600 }),
  vento: (d, t) => chiar(d, t, 4, { vol: 0.12, tipo: 'bandpass', f: 400, fAte: 900, q: 1, ataque: 1.5 }),
  passaro: (d, t) => { for (let i = 0; i < 3; i++) tom(d, t + i * 0.15, r(2500, 3200), 0.1, { vol: 0.06, ate: r(3500, 4200) }); },
  fritura: (d, t) => chiar(d, t, 3, { vol: 0.1, tipo: 'highpass', f: 4000, ataque: 0.3 }),
  faca: (d, t) => { for (let i = 0; i < 6; i++) chiar(d, t + i * 0.2, 0.03, { vol: 0.35, tipo: 'bandpass', f: 1800, q: 3 }); },
  baixoJazz: (d, t) => [43, 47, 50, 52].forEach((n, i) => tom(d, t + i * 0.4, freq(n), 0.38, { tipo: 'triangle', vol: 0.18, filtro: 600 })),
  laser: (d, t) => { tom(d, t, 1800, 0.25, { tipo: 'square', vol: 0.06, ate: 200 }); tom(d, t + 0.3, 1500, 0.25, { tipo: 'square', vol: 0.06, ate: 180 }); },
  nave: (d, t) => tom(d, t, 80, 3, { tipo: 'sawtooth', vol: 0.07, filtro: 400, ate: 110, ataque: 1 }),
  tensao: (d, t) => { for (let i = 0; i < 8; i++) tom(d, t + i * 0.25, 110, 0.12, { tipo: 'sawtooth', vol: 0.06, filtro: 500 }); },
  fanfarra: (d, t) => [67, 72, 76, 79].forEach((n, i) => tom(d, t + i * 0.1, freq(n), 0.7, { tipo: 'sawtooth', vol: 0.06, filtro: 2500 })),
  tambor: (d, t) => { for (let i = 0; i < 6; i++) tom(d, t + i * 0.3, 90, 0.2, { vol: 0.4, ate: 50 }); },
  jingle: (d, t) => [76, 79, 84, 79, 88].forEach((n, i) => tom(d, t + i * 0.14, freq(n), 0.3, { tipo: 'triangle', vol: 0.12 })),
  banda: (d, t) => { const m = [60, 64, 67, 72, 67, 64, 65, 69]; m.forEach((n, i) => { tom(d, t + i * 0.22, freq(n), 0.25, { tipo: 'square', vol: 0.05, filtro: 2200 }); if (i % 2 === 0) tom(d, t + i * 0.22, 70, 0.15, { vol: 0.3, ate: 40 }); }); },
  carimbo: (d, t) => { tom(d, t, 90, 0.35, { vol: 0.9, ate: 35 }); chiar(d, t, 0.12, { vol: 0.6, f: 1200 }); },
  fitaVHS: (d, t) => chiar(d, t, 3, { vol: 0.04, tipo: 'highpass', f: 6000, ataque: 0.5 }),
};

/** Repertório de cada ambiente: efeitos sorteados a cada poucos segundos. */
const REPERTORIO: Record<Ambiente, string[]> = {
  acao: ['tiro', 'rajada', 'explosao', 'passos', 'passos', 'tiro'],
  terror: ['coracao', 'rangido', 'drone', 'rangido'],
  policial: ['sirene', 'passos', 'tiro', 'tensao'],
  comedia: ['risada', 'boing', 'risada'],
  sitcom: ['risada', 'risada', 'aplausos'],
  humor: ['risada', 'boing', 'aplausos'],
  novela: ['cordas', 'cordasTristes'],
  drama: ['cordasTristes', 'cordas'],
  minisserie: ['cordas', 'tambor', 'cordasTristes'],
  telejornal: ['vinhetaJornal', 'teclado', 'teclado'],
  esporte: ['torcida', 'apito', 'torcida'],
  auditorio: ['aplausos', 'fanfarra', 'aplausos'],
  reality: ['tensao', 'tambor', 'aplausos'],
  infantil: ['xilofone', 'boing', 'xilofone'],
  documentario: ['vento', 'passaro', 'passaro'],
  talkshow: ['baixoJazz', 'risada', 'aplausos'],
  culinaria: ['fritura', 'faca'],
  ficcao: ['laser', 'nave', 'laser'],
  bloco_infantil: ['xilofone', 'aplausos', 'boing', 'jingle'],
  anime: ['laser', 'tambor', 'rajada'],
  animacao: ['xilofone', 'boing', 'banda'],
  romance: ['cordas', 'banda'],
  suspense: ['tensao', 'coracao', 'rangido'],
  teen: ['risada', 'banda', 'tambor'],
  dorama: ['cordas', 'cordasTristes'],
  classico: ['fitaVHS', 'risada', 'banda'],
  game: ['fanfarra', 'tensao', 'aplausos'],
  variedades: ['jingle', 'aplausos', 'banda'],
  revista: ['vinhetaJornal', 'tensao', 'fanfarra'],
  musical: ['banda', 'banda', 'aplausos'],
  pre_escolar: ['xilofone', 'boing'],
  educativo: ['xilofone', 'jingle'],
  infantil_live: ['risada', 'xilofone'],
  policialesco: ['sirene', 'vinhetaJornal', 'tensao'],
  debate: ['teclado', 'tensao'],
  rural: ['passaro', 'vento'],
  religioso: ['cordas'],
  luta: ['torcida', 'tambor'],
  intervalo: ['jingle'],
  local: ['fitaVHS'],
  nada: [],
} as Record<Ambiente, string[]>;

let ambienteAtual: Ambiente = 'nada';
let timerAmb: number | null = null;

function pararAmbiente() { if (timerAmb !== null) { window.clearTimeout(timerAmb); timerAmb = null; } }

/** Toca o ambiente do que está na tela (troca só se mudou). */
export function tocarAmbiente(a: Ambiente) {
  if (a === ambienteAtual) return;
  ambienteAtual = a;
  pararAmbiente();
  aplicarVolumes();
  if (!ctx || !saidaEfeitos || !prefs.efeitos || a === 'nada') return;
  const lista = REPERTORIO[a] || [];
  if (!lista.length) return;
  const passo = () => {
    if (!ctx || !saidaEfeitos) return;
    const ef = E[lista[Math.floor(Math.random() * lista.length)]];
    ef?.(saidaEfeitos, ctx.currentTime + 0.05);
    timerAmb = window.setTimeout(passo, a === 'intervalo' ? 6000 : r(2200, 4500));
  };
  passo();
}

/** Para o ambiente (TV saiu da tela). */
export function silenciarTV() { ambienteAtual = 'nada'; pararAmbiente(); aplicarVolumes(); }

/** Chiado de troca de canal. */
export function chiado() {
  if (!ctx || !saidaEfeitos || !prefs.efeitos) return;
  chiar(saidaEfeitos, ctx.currentTime, 0.4, { vol: 0.5, tipo: 'highpass', f: 1200 });
}

/** Efeito avulso (ex.: aplausos na premiação). */
export function efeito(nome: keyof typeof E) {
  if (!ctx || !saidaEfeitos || !prefs.efeitos) return;
  E[nome]?.(saidaEfeitos, ctx.currentTime + 0.02);
}

// ---------- música de fundo ----------
let timerMusica: number | null = null;
let proximoCompasso = 0;
let compasso = 0;
// Progressão suave (lo-fi): Imaj7 – vi7 – IV maj7 – V
const ACORDES = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]];
const MELODIA = [72, 74, 76, 79, 81, 79, 76, 74];
const TEMPO_COMPASSO = 2.4; // segundos

function agendarCompasso(t: number) {
  if (!saidaMusica) return;
  const ac = ACORDES[compasso % ACORDES.length];
  ac.forEach((n) => tom(saidaMusica!, t, freq(n), TEMPO_COMPASSO + 0.3, { tipo: 'triangle', vol: 0.05, ataque: 0.4, filtro: 1400 }));
  tom(saidaMusica, t, freq(ac[0] - 24), TEMPO_COMPASSO * 0.5, { tipo: 'sine', vol: 0.18 });
  tom(saidaMusica, t + TEMPO_COMPASSO * 0.5, freq(ac[0] - 24 + 7), TEMPO_COMPASSO * 0.45, { tipo: 'sine', vol: 0.14 });
  for (let i = 0; i < 4; i++) {
    // chimbal suave
    chiar(saidaMusica, t + i * (TEMPO_COMPASSO / 4) + TEMPO_COMPASSO / 8, 0.05, { vol: 0.05, tipo: 'highpass', f: 7000 });
    if (Math.random() < 0.55) tom(saidaMusica, t + i * (TEMPO_COMPASSO / 4), freq(MELODIA[(compasso * 3 + i * 2 + Math.floor(Math.random() * 3)) % MELODIA.length]), 0.5, { vol: 0.06 });
  }
  compasso++;
}

function iniciarMusica() {
  if (!ctx || timerMusica !== null) return;
  proximoCompasso = ctx.currentTime + 0.1;
  const loop = () => {
    if (!ctx) return;
    while (proximoCompasso < ctx.currentTime + 1.2) { agendarCompasso(proximoCompasso); proximoCompasso += TEMPO_COMPASSO; }
    timerMusica = window.setTimeout(loop, 400);
  };
  loop();
}
function pararMusica() { if (timerMusica !== null) { window.clearTimeout(timerMusica); timerMusica = null; } }
