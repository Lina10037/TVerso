import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Estado } from './tipos';
import { VERSAO, avancarHora, novoJogo } from './motor';

const CHAVE = 'tverso.jogo';
/** milissegundos reais por hora de jogo em velocidade 1 */
const MS_HORA = 3000;

interface Jogo {
  estado: Estado | null;
  /** Executa uma ação no estado (recebe uma cópia). Retorna a mensagem de erro, se houver. */
  agir: (acao: (e: Estado) => string | null | void) => string | null;
  iniciar: (cfg: { nome: string; cor: string; tipo: 'aberta' | 'cabo' }) => void;
  apagar: () => void;
  setVelocidade: (v: number) => void;
}

const Ctx = createContext<Jogo | null>(null);

function carregar(): Estado | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const e = JSON.parse(bruto) as Estado;
    return e.versao === VERSAO ? e : null;
  } catch {
    return null;
  }
}

export function JogoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado | null>(() => carregar());
  const ref = useRef(estado);
  ref.current = estado;

  // salva no navegador
  useEffect(() => {
    try {
      if (estado) localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      /* sem armazenamento */
    }
  }, [estado]);

  // relógio do jogo
  const velocidade = estado?.velocidade || 0;
  const falido = estado?.falido || false;
  useEffect(() => {
    if (!velocidade || falido) return;
    const id = window.setInterval(() => {
      setEstado((anterior) => {
        if (!anterior) return anterior;
        const e = structuredClone(anterior);
        avancarHora(e);
        return e;
      });
    }, MS_HORA / velocidade);
    return () => window.clearInterval(id);
  }, [velocidade, falido]);

  const agir = useCallback((acao: (e: Estado) => string | null | void) => {
    const atual = ref.current;
    if (!atual) return 'Nenhum jogo em andamento.';
    const e = structuredClone(atual);
    const erro = acao(e) || null;
    if (!erro) {
      ref.current = e;
      // se o relógio avançou nesse meio-tempo, aplica a ação de novo no estado mais recente
      setEstado((anterior) => {
        if (!anterior || anterior === atual) return e;
        const e2 = structuredClone(anterior);
        acao(e2);
        return e2;
      });
    }
    return erro;
  }, []);

  const iniciar = useCallback((cfg: { nome: string; cor: string; tipo: 'aberta' | 'cabo' }) => setEstado(novoJogo(cfg)), []);
  const apagar = useCallback(() => {
    try { localStorage.removeItem(CHAVE); } catch { /* ignora */ }
    setEstado(null);
  }, []);
  const setVelocidade = useCallback((v: number) => { agir((e) => { e.velocidade = v; }); }, [agir]);

  return <Ctx.Provider value={{ estado, agir, iniciar, apagar, setVelocidade }}>{children}</Ctx.Provider>;
}

export function useJogo() {
  const j = useContext(Ctx);
  if (!j) throw new Error('useJogo fora do JogoProvider');
  return j;
}
