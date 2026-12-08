// Conexão com o servidor do multiplayer (Supabase).
// A publishable key é pública por natureza: o que ela pode fazer é limitado
// pelas regras de segurança (RLS) e funções do banco (backend/database).
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://uiapucwsicnzlhehmnwv.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_a3wT0DHtKOpBmeiLp1Q3xA_OAjAYclR';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tverso.auth' },
});

/** O login é por usuário; o Supabase precisa de um e-mail, então geramos um interno. */
export const emailDoUsuario = (usuario: string) => `${usuario}@jogadores.tverso.app`;
export const USUARIO_VALIDO = /^[a-z0-9_]{3,20}$/;

/** Linha da tabela emissoras no servidor. */
export interface EmissoraOnline {
  id: string;
  dono: string;
  nome: string;
  cor: string;
  logo: string | null;
  tipo: 'aberta' | 'cabo' | 'dupla';
  regiao: string;
  numero: number | null;
  concessao: boolean;
  transmissor: string | null;
  contrato_cabo: boolean;
  no_ar: boolean;
  caixa: number;
  prestigio: number;
  cobertura: number;
  assinantes: number;
  criado_em: string;
}

/** Mensagens de erro em português. */
export function traduzirErro(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return 'Usuário ou senha incorretos.';
  if (/User already registered/i.test(msg)) return 'Esse nome de usuário já existe.';
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/Email not confirmed/i.test(msg)) return 'A confirmação de e-mail está ligada no Supabase. Desligue em Authentication → Sign In / Providers → Email → Confirm email.';
  if (/Database error saving new user/i.test(msg)) return 'Não foi possível criar a conta. O nome de usuário pode já existir ou o script do banco ainda não foi rodado.';
  if (/relation .* does not exist|Could not find the (table|function)/i.test(msg)) return 'O banco ainda não foi preparado. Rode o script backend/database/001_inicial.sql no Supabase.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sem conexão com o servidor. Verifique a internet.';
  if (/rate limit/i.test(msg)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  return msg;
}
