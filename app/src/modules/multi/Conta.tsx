import { useState } from 'react';
import { USUARIO_VALIDO, emailDoUsuario, supabase, traduzirErro } from '../../services/supabase';

/** Entrar ou criar conta com usuário + senha. */
export default function Conta({ sugestao }: { sugestao?: string }) {
  const [aba, setAba] = useState<'entrar' | 'criar'>('entrar');
  const [usuario, setUsuario] = useState(() => (sugestao || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20));
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const u = usuario.trim().toLowerCase();
  const usuarioOk = USUARIO_VALIDO.test(u);

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setMsg(null);
    if (!usuarioOk) return setMsg('Usuário: 3 a 20 caracteres, só letras minúsculas, números e _.');
    if (senha.length < 6) return setMsg('A senha precisa ter pelo menos 6 caracteres.');
    if (aba === 'criar' && senha !== senha2) return setMsg('As senhas não são iguais.');
    setEnviando(true);
    try {
      if (aba === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: emailDoUsuario(u), password: senha });
        if (error) throw error;
      } else {
        const { data: existe, error: erroBusca } = await supabase.from('perfis').select('id').eq('usuario', u).maybeSingle();
        if (erroBusca) throw erroBusca;
        if (existe) throw new Error('Esse nome de usuário já existe.');
        const { data, error } = await supabase.auth.signUp({ email: emailDoUsuario(u), password: senha, options: { data: { usuario: u } } });
        if (error) throw error;
        if (!data.session) {
          throw new Error('Conta criada, mas a confirmação de e-mail está ligada no Supabase. Desligue em Authentication → Sign In / Providers → Email → Confirm email, e depois entre.');
        }
      }
    } catch (e) {
      setMsg(traduzirErro((e as Error).message));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="conta">
      <div className="abas">
        <button className={`aba ${aba === 'entrar' ? 'ativo' : ''}`} onClick={() => { setAba('entrar'); setMsg(null); }}>Entrar</button>
        <button className={`aba ${aba === 'criar' ? 'ativo' : ''}`} onClick={() => { setAba('criar'); setMsg(null); }}>Criar conta</button>
      </div>
      <form className="conta__form" onSubmit={enviar}>
        <label className="campo">
          <span>Usuário</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value.toLowerCase())} placeholder="ex.: lina_tv" autoComplete="username" maxLength={20} />
          {usuario && !usuarioOk && <small className="dica">3 a 20 caracteres: letras minúsculas, números e _</small>}
        </label>
        <label className="campo">
          <span>Senha</span>
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'} />
        </label>
        {aba === 'criar' && (
          <label className="campo">
            <span>Repita a senha</span>
            <input type="password" value={senha2} onChange={(e) => setSenha2(e.target.value)} autoComplete="new-password" />
          </label>
        )}
        {msg && <div className="alerta">{msg}</div>}
        <button className="botao botao--principal" type="submit" disabled={enviando}>
          {enviando ? 'Aguarde…' : aba === 'entrar' ? 'Entrar no mundo TVerso' : 'Criar minha conta'}
        </button>
        {aba === 'criar' && (
          <small className="dica">
            Cada nome de usuário é único: ninguém mais pode usar o seu. Guarde bem a senha, porque não há recuperação por e-mail.
            Contas sem acesso por 90 dias são apagadas e o nome fica livre de novo.
          </small>
        )}
      </form>
    </div>
  );
}
