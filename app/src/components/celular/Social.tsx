import { useCallback, useEffect, useState } from 'react';
import { supabase, traduzirErro } from '../../services/supabase';
import { useAuth } from '../../services/auth';
import { useJogo } from '../../jogo/JogoContext';
import { publicarNoSocial } from '../../jogo/motor';
import { dataTexto } from '../../jogo/tempo';

interface PostOnline { id: number; autor: string; texto: string; criado_em: string }

/** "TVerso Social": no single, posts dos robôs; no multi, posts dos jogadores. */
export default function Social({ modo }: { modo: 'single' | 'multi' }) {
  return (
    <div className="app-social">
      <div className="app-cab app-cab--social">📣 TVerso Social <small>{modo === 'multi' ? 'jogadores' : 'robôs'}</small></div>
      {modo === 'multi' ? <FeedOnline /> : <FeedSingle />}
    </div>
  );
}

function Escrever({ onPublicar }: { onPublicar: (t: string) => Promise<string | null> | string | null }) {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  return (
    <form className="social-escrever" onSubmit={async (e) => {
      e.preventDefault();
      const falha = await onPublicar(texto);
      if (falha) setErro(falha); else { setTexto(''); setErro(null); }
    }}>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O que está passando na sua TV?" maxLength={500} rows={2} />
      <button type="submit" disabled={!texto.trim()}>Publicar</button>
      {erro && <small className="app-aviso">{erro}</small>}
    </form>
  );
}

function FeedSingle() {
  const { estado, agir } = useJogo();
  const { perfil } = useAuth();
  if (!estado) return <p className="app-vazio">Funde sua emissora no single player para ver a rede social dos robôs.</p>;
  const posts = estado.social || [];
  return (
    <div className="app-lista">
      <Escrever onPublicar={(t) => agir((e) => publicarNoSocial(e, t, `@${perfil?.usuario || 'você'}`))} />
      {posts.length === 0 && <p className="app-vazio">Ainda ninguém postou. Deixe o relógio do jogo andar.</p>}
      {posts.map((p) => (
        <div key={p.id} className={`post ${p.eu ? 'post--eu' : ''}`}>
          <span className="post__avatar">{p.avatar}</span>
          <div>
            <strong>{p.autor}</strong> <small>· {dataTexto(p.dia, false)} {String(p.hora).padStart(2, '0')}h</small>
            <p>{p.texto}</p>
            <small>❤️ {p.curtidas}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function FeedOnline() {
  const { perfil } = useAuth();
  const [posts, setPosts] = useState<PostOnline[]>([]);
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('posts').select('id, autor, texto, criado_em').order('criado_em', { ascending: false }).limit(50);
    if (error) return setErro(/posts|does not exist|Could not find/i.test(error.message) ? 'A rede social ainda não foi ativada. Rode o script 002_social.sql no Supabase.' : traduzirErro(error.message));
    const lista = (data as PostOnline[]) || [];
    setPosts(lista);
    const ids = [...new Set(lista.map((p) => p.autor))];
    if (ids.length) {
      const { data: perfis } = await supabase.from('perfis').select('id, usuario').in('id', ids);
      setNomes(Object.fromEntries((perfis || []).map((p) => [p.id, p.usuario])));
    }
  }, []);

  useEffect(() => {
    carregar();
    const id = window.setInterval(carregar, 10000);
    return () => window.clearInterval(id);
  }, [carregar]);

  const publicar = async (t: string) => {
    const texto = t.trim().slice(0, 500);
    if (!texto) return 'Escreva algo.';
    const { error } = await supabase.from('posts').insert({ texto });
    if (error) return traduzirErro(error.message);
    carregar();
    return null;
  };

  const apagar = async (id: number) => {
    await supabase.from('posts').delete().eq('id', id);
    carregar();
  };

  return (
    <div className="app-lista">
      <Escrever onPublicar={publicar} />
      {erro && <div className="app-aviso">{erro}</div>}
      {!erro && posts.length === 0 && <p className="app-vazio">Seja o primeiro a postar no mundo TVerso!</p>}
      {posts.map((p) => (
        <div key={p.id} className={`post ${p.autor === perfil?.id ? 'post--eu' : ''}`}>
          <span className="post__avatar">{(nomes[p.autor] || '?')[0].toUpperCase()}</span>
          <div>
            <strong>@{nomes[p.autor] || '…'}</strong> <small>· {new Date(p.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small>
            <p>{p.texto}</p>
            {p.autor === perfil?.id && <button className="post__apagar" onClick={() => apagar(p.id)}>apagar</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
