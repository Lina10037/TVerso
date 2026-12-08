// Preferências da conta neste aparelho: último modo e função escolhidos.
import type { FuncaoId } from '../modules/comum/funcoes';

export interface Sessao {
  nome: string;
  modo?: 'single' | 'multi';
  funcao: FuncaoId | null;
}

const chave = (uid: string) => `tverso.sessao.${uid}`;

export function lerSessao(uid: string): Omit<Sessao, 'nome'> {
  try {
    const bruto = localStorage.getItem(chave(uid));
    if (bruto) return JSON.parse(bruto);
  } catch {
    /* ignora */
  }
  return { funcao: null };
}

export function salvarSessao(uid: string, sessao: Omit<Sessao, 'nome'>): void {
  try {
    localStorage.setItem(chave(uid), JSON.stringify({ modo: sessao.modo, funcao: sessao.funcao }));
  } catch {
    /* navegador sem armazenamento */
  }
}
