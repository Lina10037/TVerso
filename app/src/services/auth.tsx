import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { lerSessao, salvarSessao } from './sessao';
import type { FuncaoId } from '../modules/comum/funcoes';

export interface Prefs {
  modo?: 'single' | 'multi';
  funcao: FuncaoId | null;
}

export interface Perfil extends Prefs {
  id: string;
  usuario: string;
}

interface Auth {
  sessao: Session | null;
  perfil: Perfil | null;
  carregando: boolean;
  sair: () => Promise<void>;
  /** Salva modo/função na conta (servidor) e neste aparelho. */
  salvarPrefs: (p: Prefs) => void;
}

const Ctx = createContext<Auth | null>(null);
const DEZ_MIN = 10 * 60 * 1000;

/** Login da conta TVerso (vale para single player e multiplayer). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      if (!data.session) setCarregando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = sessao?.user.id;
  useEffect(() => {
    if (!sessao || !uid) { setPerfil(null); return; }
    let cancelado = false;
    setCarregando(true);
    (async () => {
      const local = lerSessao(uid);
      // tenta ler preferências do servidor; se o script 003 ainda não rodou, usa só o aparelho
      let resposta = await supabase.from('perfis').select('id, usuario, modo, funcao').eq('id', uid).maybeSingle();
      if (resposta.error) resposta = (await supabase.from('perfis').select('id, usuario').eq('id', uid).maybeSingle()) as typeof resposta;
      const data = resposta.data;
      if (cancelado) return;
      const usuario = (data as { usuario?: string } | null)?.usuario || String(sessao.user.user_metadata?.usuario || 'jogador');
      const servidor = data as { modo?: Prefs['modo'] | null; funcao?: FuncaoId | null } | null;
      const prefs: Prefs = {
        modo: servidor?.modo || local.modo,
        funcao: servidor?.funcao || local.funcao || null,
      };
      salvarSessao(uid, prefs);
      setPerfil({ id: uid, usuario, ...prefs });
      setCarregando(false);
      supabase.rpc('registrar_acesso').then(() => {}, () => {});
    })();
    return () => { cancelado = true; };
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // mantém a conta ativa enquanto o jogo está aberto
  useEffect(() => {
    if (!uid) return;
    const id = window.setInterval(() => { supabase.rpc('registrar_acesso').then(() => {}, () => {}); }, DEZ_MIN);
    return () => window.clearInterval(id);
  }, [uid]);

  const salvarPrefs = useCallback((p: Prefs) => {
    setPerfil((atual) => {
      if (!atual) return atual;
      salvarSessao(atual.id, p);
      supabase.from('perfis').update({ modo: p.modo ?? null, funcao: p.funcao }).eq('id', atual.id).then(() => {}, () => {});
      return { ...atual, ...p };
    });
  }, []);

  const sair = useCallback(async () => {
    await supabase.auth.signOut();
    setSessao(null);
    setPerfil(null);
  }, []);

  return <Ctx.Provider value={{ sessao, perfil, carregando, sair, salvarPrefs }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth fora do AuthProvider');
  return a;
}
