// Sessão temporária guardada no próprio navegador.
// Na Fase 2 isto será trocado pelo login real no servidor (Supabase).
import type { FuncaoId } from '../modules/comum/funcoes';

const CHAVE = 'tverso.sessao';

export interface Sessao {
  nome: string;
  modo?: 'single' | 'multi';
  funcao: FuncaoId | null;
}

export function lerSessao(): Sessao | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as Sessao) : null;
  } catch {
    return null;
  }
}

export function salvarSessao(sessao: Sessao): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(sessao));
  } catch {
    /* navegador sem armazenamento: segue só na memória */
  }
}

export function sair(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    /* ignora */
  }
}
