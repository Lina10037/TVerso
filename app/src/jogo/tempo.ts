// Tempo real do TVerso: o jogo segue o relógio do mundo real, no fuso da região.

export const FUSOS: Record<string, string> = {
  mao: 'America/Manaus',
};
export const fusoDaRegiao = (regiao: string) => FUSOS[regiao] || 'America/Sao_Paulo';

const formatadores: Record<string, Intl.DateTimeFormat> = {};

/** Data e hora atuais no fuso da região. dia = dias desde 01/01/1970 (data local). */
export function agoraNaRegiao(regiao: string, quando = new Date()) {
  const tz = fusoDaRegiao(regiao);
  const f = (formatadores[tz] ||= new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }));
  const p = Object.fromEntries(f.formatToParts(quando).map((x) => [x.type, x.value]));
  const dia = Math.floor(Date.UTC(+p.year, +p.month - 1, +p.day) / 86_400_000);
  const minuto = (+p.hour % 24) * 60 + +p.minute;
  return { dia, minuto };
}

/** Dia da semana (0 = segunda … 6 = domingo) de um dia absoluto. */
export const diaDaSemana = (dia: number) => (new Date(dia * 86_400_000).getUTCDay() + 6) % 7;

/** Segunda-feira da semana do dia. */
export const segundaDe = (dia: number) => dia - diaDaSemana(dia);

const DIAS_CURTO = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

export function dataTexto(dia: number, comSemana = true) {
  const d = new Date(dia * 86_400_000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${comSemana ? `${DIAS_CURTO[diaDaSemana(dia)]}, ` : ''}${dd}/${mm}/${d.getUTCFullYear()}`;
}

export const hhmm = (minuto: number) => {
  const m = ((minuto % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export function duracaoTexto(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}
