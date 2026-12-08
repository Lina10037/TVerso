import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Papo from './Papo';
import Social from './Social';
import { useAuth } from '../../services/auth';
import { useJogo } from '../../jogo/JogoContext';
import { supabase } from '../../services/supabase';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { diaSemana, inicios, jogadorDe } from '../../jogo/motor';
import { dataTexto, duracaoTexto, hhmm } from '../../jogo/tempo';

type App = 'papo' | 'social' | 'noticias' | 'banco' | 'agenda' | 'ajustes';

const APPS: { id: App; nome: string; icone: string; cor: string }[] = [
  { id: 'papo', nome: 'Papo', icone: '💬', cor: '#25d366' },
  { id: 'social', nome: 'Social', icone: '📣', cor: '#e84393' },
  { id: 'noticias', nome: 'Notícias', icone: '📰', cor: '#3aa0ff' },
  { id: 'banco', nome: 'Banco', icone: '🏦', cor: '#f5c451' },
  { id: 'agenda', nome: 'Grade', icone: '📅', cor: '#ff8a3d' },
  { id: 'ajustes', nome: 'Ajustes', icone: '⚙️', cor: '#8b93a7' },
];

/** Celular flutuante do jogo, com apps. Aparece em todas as telas depois do login. */
export default function Celular({ modo }: { modo: 'single' | 'multi' }) {
  const { perfil } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [app, setApp] = useState<App | null>(null);
  const [avisos, setAvisos] = useState(0);
  const [agora, setAgora] = useState(() => new Date());

  const contar = useCallback(async () => {
    if (!perfil) return;
    const [{ count: m }, { count: c }] = await Promise.all([
      supabase.from('mensagens').select('id', { count: 'exact', head: true }).eq('para', perfil.id).eq('lida', false),
      supabase.from('convites').select('id', { count: 'exact', head: true }).eq('para', perfil.id).eq('status', 'pendente'),
    ]);
    setAvisos((m || 0) + (c || 0));
  }, [perfil]);

  useEffect(() => {
    contar();
    const id = window.setInterval(() => { contar(); setAgora(new Date()); }, 15000);
    return () => window.clearInterval(id);
  }, [contar]);

  if (!perfil) return null;

  return (
    <>
      {!aberto && (
        <button className="cel-fab" onClick={() => { setAberto(true); contar(); }} aria-label="Abrir celular">
          📱{avisos > 0 && <i className="bolinha">{avisos}</i>}
        </button>
      )}
      {aberto && (
        <div className="cel-fundo" onClick={() => setAberto(false)}>
          <div className="cel" onClick={(e) => e.stopPropagation()}>
            <div className="cel__entalhe" />
            <div className="cel__status">
              <span>{agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              <span>{modo === 'multi' ? '🌍 online' : '🕹️ single'} · 📶 🔋</span>
            </div>
            <div className="cel__tela">
              {app === null ? (
                <div className="cel__inicio">
                  <p className="cel__saudacao">Olá, @{perfil.usuario}</p>
                  <div className="cel__apps">
                    {APPS.map((a) => (
                      <button key={a.id} className="cel__app" onClick={() => { setApp(a.id); if (a.id === 'papo') window.setTimeout(contar, 3000); }}>
                        <span style={{ background: a.cor }}>{a.icone}{a.id === 'papo' && avisos > 0 && <i className="bolinha">{avisos}</i>}</span>
                        <small>{a.nome}</small>
                      </button>
                    ))}
                  </div>
                </div>
              ) : app === 'papo' ? <Papo />
                : app === 'social' ? <Social modo={modo} />
                : app === 'noticias' ? <Noticias modo={modo} />
                : app === 'banco' ? <Banco modo={modo} />
                : app === 'agenda' ? <Agenda modo={modo} />
                : <Ajustes modo={modo} onFechar={() => setAberto(false)} />}
            </div>
            <div className="cel__barra">
              <button onClick={() => setApp(null)} aria-label="Início">◯</button>
              <button onClick={() => setAberto(false)} aria-label="Fechar">✕</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SoSingle() {
  return <p className="app-vazio">No multiplayer este app chega junto com a grade e a audiência online.</p>;
}

function Noticias({ modo }: { modo: 'single' | 'multi' }) {
  const { estado } = useJogo();
  const [novas, setNovas] = useState<{ nome: string; regiao: string; criado_em: string }[]>([]);
  useEffect(() => {
    if (modo !== 'multi') return;
    supabase.from('emissoras').select('nome, regiao, criado_em').order('criado_em', { ascending: false }).limit(15)
      .then(({ data }) => setNovas((data as typeof novas) || []));
  }, [modo]);
  return (
    <div>
      <div className="app-cab app-cab--noticias">📰 TVerso Notícias</div>
      <div className="app-lista">
        {modo === 'single' ? (
          !estado ? <p className="app-vazio">Funde sua emissora para receber notícias.</p>
            : estado.noticias.map((n) => <div key={n.id} className={`noticia noticia--${n.tipo}`}><small>{dataTexto(n.dia, false)} · {String(n.hora).padStart(2, '0')}h</small>{n.texto}</div>)
        ) : (
          <>
            <p className="app-rotulo">Novas emissoras no mundo online</p>
            {novas.length === 0 && <p className="app-vazio">Nenhuma ainda.</p>}
            {novas.map((n, i) => <div key={i} className="noticia noticia--bom"><small>{new Date(n.criado_em).toLocaleDateString('pt-BR')} · {n.regiao.toUpperCase()}</small>{n.nome} foi fundada!</div>)}
          </>
        )}
      </div>
    </div>
  );
}

function Banco({ modo }: { modo: 'single' | 'multi' }) {
  const { estado } = useJogo();
  const navigate = useNavigate();
  const { perfil } = useAuth();
  const [caixaOnline, setCaixaOnline] = useState<number | null>(null);
  useEffect(() => {
    if (modo !== 'multi' || !perfil) return;
    supabase.from('emissoras').select('caixa').eq('dono', perfil.id).maybeSingle().then(({ data }) => setCaixaOnline(data ? Number(data.caixa) : null));
  }, [modo, perfil]);
  const eu = estado ? jogadorDe(estado) : null;
  return (
    <div>
      <div className="app-cab app-cab--banco">🏦 Banco TVerso</div>
      <div className="app-lista">
        {modo === 'multi' ? (
          <div className="banco-cartao"><small>Saldo da emissora online</small><strong>{caixaOnline === null ? '—' : dinheiro(caixaOnline)}</strong></div>
        ) : !eu ? <p className="app-vazio">Funde sua emissora para abrir a conta.</p> : (
          <>
            <div className="banco-cartao"><small>Saldo · {eu.nome}</small><strong>{dinheiro(eu.caixa)}</strong></div>
            <div className="banco-cartao banco-cartao--claro"><small>Empréstimo em aberto</small><strong>{dinheiro(eu.emprestimo)}</strong></div>
            <button className="app-botao" onClick={() => navigate('/painel/financas')}>Abrir Finanças da emissora</button>
          </>
        )}
      </div>
    </div>
  );
}

function Agenda({ modo }: { modo: 'single' | 'multi' }) {
  const { estado } = useJogo();
  if (modo === 'multi') return <div><div className="app-cab">📅 Grade de hoje</div><SoSingle /></div>;
  if (!estado) return <div><div className="app-cab">📅 Grade de hoje</div><p className="app-vazio">Funde sua emissora primeiro.</p></div>;
  const eu = jogadorDe(estado);
  const d = diaSemana(estado);
  return (
    <div>
      <div className="app-cab app-cab--agenda">📅 Grade de hoje · {dataTexto(estado.dia)}</div>
      <div className="app-lista">
        {eu.grade[d].length === 0 && <p className="app-vazio">Nenhum programa hoje.</p>}
        {eu.grade[d].map((it, i) => {
          const ini = inicios(eu.grade[d])[i];
          const p = it.p ? estado.programas[it.p] : null;
          const agora = estado.minuto >= ini && estado.minuto < ini + it.dur;
          return (
            <div key={it.id} className={`agenda-linha ${agora ? 'agora' : ''}`}>
              <b>{hhmm(ini)}</b>
              <span>{p ? `${GENEROS[p.genero].emoji} ${p.titulo}` : it.tipo === 'intervalo' ? `📺 Intervalo (${it.dur} min)` : `📼 Local (${duracaoTexto(it.dur)})`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Ajustes({ modo, onFechar }: { modo: 'single' | 'multi'; onFechar: () => void }) {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  return (
    <div>
      <div className="app-cab">⚙️ Ajustes</div>
      <div className="app-lista">
        <div className="banco-cartao banco-cartao--claro"><small>Conta</small><strong>@{perfil?.usuario}</strong></div>
        <p className="app-rotulo">Modo atual: {modo === 'multi' ? 'Multiplayer' : 'Single player'}. Amigos e chat valem nos dois.</p>
        <button className="app-botao" onClick={() => { onFechar(); navigate('/modo'); }}>Trocar modo de jogo</button>
        <button className="app-botao app-botao--perigo" onClick={() => { onFechar(); sair(); }}>Sair da conta</button>
      </div>
    </div>
  );
}
