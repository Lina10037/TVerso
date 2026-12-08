import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export interface Perfil {
  id: string;
  usuario: string;
}

interface Auth {
  sessao: Session | null;
  perfil: Perfil | null;
  carregando: boolean;
  sair: () => Promise<void>;
}

const Ctx = createContext<Auth | null>(null);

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

  useEffect(() => {
    if (!sessao) { setPerfil(null); return; }
    const uid = sessao.user.id;
    const usuarioMeta = String(sessao.user.user_metadata?.usuario || '');
    supabase.from('perfis').select('id, usuario').eq('id', uid).maybeSingle().then(({ data }) => {
      setPerfil(data ? (data as Perfil) : { id: uid, usuario: usuarioMeta || 'jogador' });
      setCarregando(false);
    });
  }, [sessao]);

  const sair = useCallback(async () => {
    await supabase.auth.signOut();
    setSessao(null);
    setPerfil(null);
  }, []);

  return <Ctx.Provider value={{ sessao, perfil, carregando, sair }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth fora do AuthProvider');
  return a;
}
