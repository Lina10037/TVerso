import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, traduzirErro } from '../../services/supabase';
import { useAuth } from '../../services/auth';

interface Amigo { id: string; usuario: string; naoLidas: number; ultima?: string }
interface Convite { id: string; de: string; usuario: string }
interface Mensagem { id: number; de: string; para: string; texto: string; criado_em: string }

const erroBanco = (m: string) =>
  /convites|mensagens|convidar|does not exist|Could not find/i.test(m)
    ? 'O chat ainda não foi ativado no servidor. Rode o script backend/database/002_social.sql no Supabase.'
    : traduzirErro(m);

/** "Papo": chat privado no estilo WhatsApp. Amigos entram por convite. Vale nos dois modos. */
export default function Papo() {
  const { perfil } = useAuth();
  const eu = perfil!.id;
  const [aba, setAba] = useState<'conversas' | 'amigos'>('conversas');
  const [amigos, setAmigos] = useState<Amigo[]>([]);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [enviados, setEnviados] = useState<string[]>([]);
  const [aberto, setAberto] = useState<Amigo | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [novo, setNovo] = useState('');

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('convites').select('id, de, para, status');
    if (error) { setMsg(erroBanco(error.message)); return; }
    const lista = data || [];
    const ids = [...new Set(lista.flatMap((c) => [c.de, c.para]).filter((x) => x !== eu))];
    const nomes: Record<string, string> = {};
    if (ids.length) {
      const { data: perfis } = await supabase.from('perfis').select('id, usuario').in('id', ids);
      (perfis || []).forEach((p) => { nomes[p.id] = p.usuario; });
    }
    const { data: naoLidas } = await supabase.from('mensagens').select('de').eq('para', eu).eq('lida', false);
    const contagem: Record<string, number> = {};
    (naoLidas || []).forEach((m) => { contagem[m.de] = (contagem[m.de] || 0) + 1; });

    setAmigos(lista.filter((c) => c.status === 'aceito').map((c) => {
      const outro = c.de === eu ? c.para : c.de;
      return { id: outro, usuario: nomes[outro] || '…', naoLidas: contagem[outro] || 0 };
    }).sort((a, b) => b.naoLidas - a.naoLidas || a.usuario.localeCompare(b.usuario)));
    setConvites(lista.filter((c) => c.status === 'pendente' && c.para === eu).map((c) => ({ id: c.id, de: c.de, usuario: nomes[c.de] || '…' })));
    setEnviados(lista.filter((c) => c.status === 'pendente' && c.de === eu).map((c) => nomes[c.para] || '…'));
  }, [eu]);

  useEffect(() => {
    carregar();
    const id = window.setInterval(carregar, 8000);
    return () => window.clearInterval(id);
  }, [carregar]);

  const convidar = async () => {
    setMsg(null);
    const { data, error } = await supabase.rpc('convidar', { p_usuario: novo.trim().toLowerCase().replace(/^@/, '') });
    if (error) return setMsg(erroBanco(error.message));
    setMsg(data === 'aceito' ? 'Vocês agora são amigos! 🎉' : 'Convite enviado! Quando a pessoa aceitar, vocês podem conversar.');
    setNovo('');
    carregar();
  };

  const responder = async (c: Convite, status: 'aceito' | 'recusado') => {
    const { error } = await supabase.from('convites').update({ status }).eq('id', c.id);
    if (error) return setMsg(erroBanco(error.message));
    carregar();
  };

  if (aberto) return <Conversa amigo={aberto} eu={eu} onVoltar={() => { setAberto(null); carregar(); }} />;

  return (
    <div className="app-papo">
      <div className="app-cab app-cab--papo">💬 Papo</div>
      <div className="app-abas">
        <button className={aba === 'conversas' ? 'ativo' : ''} onClick={() => setAba('conversas')}>Conversas</button>
        <button className={aba === 'amigos' ? 'ativo' : ''} onClick={() => setAba('amigos')}>
          Amigos{convites.length > 0 && <i className="bolinha">{convites.length}</i>}
        </button>
      </div>
      {msg && <div className="app-aviso" onClick={() => setMsg(null)}>{msg}</div>}

      {aba === 'conversas' ? (
        <div className="app-lista">
          {amigos.length === 0 && <p className="app-vazio">Nenhum amigo ainda. Vá em <b>Amigos</b> e convide pelo nome de usuário.</p>}
          {amigos.map((a) => (
            <button key={a.id} className="papo-contato" onClick={() => setAberto(a)}>
              <span className="papo-avatar">{a.usuario[0]?.toUpperCase()}</span>
              <span className="papo-nome"><strong>@{a.usuario}</strong><small>Toque para conversar</small></span>
              {a.naoLidas > 0 && <i className="bolinha">{a.naoLidas}</i>}
            </button>
          ))}
        </div>
      ) : (
        <div className="app-lista">
          <div className="papo-add">
            <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="@usuario do amigo" />
            <button onClick={convidar} disabled={!novo.trim()}>Convidar</button>
          </div>
          {convites.length > 0 && <p className="app-rotulo">Convites recebidos</p>}
          {convites.map((c) => (
            <div key={c.id} className="papo-contato">
              <span className="papo-avatar">{c.usuario[0]?.toUpperCase()}</span>
              <span className="papo-nome"><strong>@{c.usuario}</strong><small>quer ser seu amigo</small></span>
              <button className="papo-sim" onClick={() => responder(c, 'aceito')}>✓</button>
              <button className="papo-nao" onClick={() => responder(c, 'recusado')}>✕</button>
            </div>
          ))}
          {enviados.length > 0 && <p className="app-rotulo">Aguardando resposta: {enviados.map((u) => `@${u}`).join(', ')}</p>}
          <p className="app-rotulo">Seu usuário: <b>@{perfil!.usuario}</b>. Passe para seus amigos.</p>
        </div>
      )}
    </div>
  );
}

function Conversa({ amigo, eu, onVoltar }: { amigo: Amigo; eu: string; onVoltar: () => void }) {
  const [msgs, setMsgs] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('mensagens')
      .select('id, de, para, texto, criado_em')
      .or(`and(de.eq.${eu},para.eq.${amigo.id}),and(de.eq.${amigo.id},para.eq.${eu})`)
      .order('criado_em', { ascending: true })
      .limit(200);
    if (error) return setErro(erroBanco(error.message));
    setMsgs((data as Mensagem[]) || []);
    await supabase.from('mensagens').update({ lida: true }).eq('para', eu).eq('de', amigo.id).eq('lida', false);
  }, [eu, amigo.id]);

  useEffect(() => {
    carregar();
    const id = window.setInterval(carregar, 4000);
    return () => window.clearInterval(id);
  }, [carregar]);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto('');
    const { error } = await supabase.from('mensagens').insert({ para: amigo.id, texto: t.slice(0, 1000) });
    if (error) setErro(erroBanco(error.message));
    carregar();
  };

  return (
    <div className="app-papo">
      <div className="app-cab app-cab--papo">
        <button className="app-voltar" onClick={onVoltar}>‹</button>
        <span className="papo-avatar papo-avatar--peq">{amigo.usuario[0]?.toUpperCase()}</span>
        @{amigo.usuario}
      </div>
      <div className="papo-conversa">
        <p className="papo-cadeado">🔒 Conversa privada entre você e @{amigo.usuario}</p>
        {erro && <div className="app-aviso">{erro}</div>}
        {msgs.map((m) => (
          <div key={m.id} className={`balao ${m.de === eu ? 'balao--eu' : ''}`}>
            {m.texto}
            <small>{new Date(m.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>
          </div>
        ))}
        <div ref={fim} />
      </div>
      <form className="papo-envio" onSubmit={enviar}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Mensagem" maxLength={1000} />
        <button type="submit" disabled={!texto.trim()}>➤</button>
      </form>
    </div>
  );
}
