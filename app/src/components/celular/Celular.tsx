import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Papo from './Papo';
import Social from './Social';
import { AppAlertas, AppAudiencia, AppClima, AppMusica, AppTV, useResumoCelular } from './MaisApps';
import { useAuth } from '../../services/auth';
import { useJogo } from '../../jogo/JogoContext';
import { supabase } from '../../services/supabase';
import { GENEROS, dinheiro } from '../../jogo/dados';
import { diaSemana, jogadorDe, linhaDoDia } from '../../jogo/motor';
import { dataTexto, duracaoTexto, hhmm } from '../../jogo/tempo';

type App = 'papo' | 'social' | 'noticias' | 'banco' | 'agenda' | 'ajustes' | 'tv' | 'alertas' | 'audiencia' | 'clima' | 'musica';

const APPS: { id: App; nome: string; icone: string; cor: string }[] = [
  { id: 'papo', nome: 'Papo', icone: '💬', cor: '#25d366' },
  { id: 'social', nome: 'Social', icone: '📣', cor: '#e84393' },
  { id: 'noticias', nome: 'Notícias', icone: '📰', cor: '#3aa0ff' },
  { id: 'banco', nome: 'Banco', icone: '🏦', cor: '#f5c451' },
  { id: 'agenda', nome: 'Grade', icone: '📅', cor: '#ff8a3d' },
  { id: 'tv', nome: 'TV', icone: '📺', cor: '#2f7bff' },
  { id: 'alertas', nome: 'Alertas', icone: '🔔', cor: '#ff4d6d' },
  { id: 'audiencia', nome: 'Audiência', icone: '📈', cor: '#0ca678' },
  { id: 'clima', nome: 'Clima', icone: '🌦️', cor: '#4dabf7' },
  { id: 'musica', nome: 'Som', icone: '🎵', cor: '#ae3ec9' },
  { id: 'ajustes', nome: 'Ajustes', icone: '⚙️', cor: '#8b93a7' },
];
const DOCK: App[] = ['papo', 'tv', 'alertas', 'noticias'];

/** Celular flutuante do jogo, com apps. Aparece em todas as telas depois do login. */
export default function Celular({ modo }: { modo: 'single' | 'multi' }) {
  const { perfil } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [app, setApp] = useState<App | null>(null);
  const [avisos, setAvisos] = useState(0);
  const [agora, setAgora] = useState(() => new Date());
  const resumo = useResumoCelular();
  const navigate = useNavigate();
  const ir = (rota: string) => { setAberto(false); navigate(rota); };
  const badge = (id: App) => (id === 'papo' ? avisos : id === 'alertas' ? resumo?.alertas || 0 : 0);
  useEffect(() => { const t = window.setInterval(() => setAgora(new Date()), 30000); return () => window.clearInterval(t); }, []);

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
          📱{avisos + (resumo?.alertas || 0) > 0 && <i className="bolinha">{avisos + (resumo?.alertas || 0)}</i>}
        </button>
      )}
      {aberto && (
        <div className="cel-fundo" onClick={() => setAberto(false)}>
          <div className="cel" onClick={(e) => e.stopPropagation()}>
            <div className="cel__entalhe" />
            <div className="cel__status">
              <span>{agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              <span>{modo === 'multi' ? '🌍' : '🕹️'} {resumo?.sinal != null ? `📶${resumo.sinal}%` : '📶'} 🔋{100 - (agora.getHours() * 3) % 60}%</span>
            </div>
            <div className="cel__tela">
              {app === null ? (
                <div className="cel__inicio" style={{ '--cor-papel': resumo?.canal?.cor || '#2f7bff' } as React.CSSProperties}>
                  <div className="cel__relogio">
                    <b>{agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b>
                    <small>{agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
                  </div>
                  <p className="cel__saudacao">Olá, @{perfil.usuario}</p>
                  {resumo?.canal && (
                    <button className="cel__widget" onClick={() => setApp('tv')}>
                      <span className="cel__widget-ao-vivo">{resumo.noAr ? '● NO AR' : 'FORA DO AR'}</span>
                      <b>{resumo.canal.nome}</b>
                      <small>📺 {resumo.agora}</small>
                      <small>👀 {resumo.pessoas} · {resumo.pts.toFixed(1)} pts{resumo.ranking ? ` · ${resumo.ranking}º lugar` : ''}</small>
                    </button>
                  )}
                  {resumo?.canal && <div className="cel__widget cel__widget--caixa"><small>💰 Caixa</small><b>{dinheiro(resumo.caixa || 0)}</b></div>}
                  <div className="cel__apps">
                    {APPS.filter((a) => !DOCK.includes(a.id)).map((a) => (
                      <button key={a.id} className="cel__app" onClick={() => setApp(a.id)}>
                        <span style={{ background: a.cor }}>{a.icone}{badge(a.id) > 0 && <i className="bolinha">{badge(a.id)}</i>}</span>
                        <small>{a.nome}</small>
                      </button>
                    ))}
                  </div>
                  <div className="cel__dock">
                    {DOCK.map((id) => {
                      const a = APPS.find((x) => x.id === id)!;
                      return (
                        <button key={id} className="cel__app" onClick={() => { setApp(id); if (id === 'papo') window.setTimeout(contar, 3000); }}>
                          <span style={{ background: a.cor }}>{a.icone}{badge(id) > 0 && <i className="bolinha">{badge(id)}</i>}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : app === 'papo' ? <Papo />
                : app === 'social' ? <Social modo={modo} />
                : app === 'noticias' ? <Noticias modo={modo} />
                : app === 'banco' ? <Banco modo={modo} />
                : app === 'agenda' ? <Agenda modo={modo} />
                : app === 'tv' ? <AppTV />
                : app === 'alertas' ? <AppAlertas onIr={ir} />
                : app === 'audiencia' ? <AppAudiencia />
                : app === 'clima' ? <AppClima />
                : app === 'musica' ? <AppMusica />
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
        {linhaDoDia(estado, eu, d).filter((x) => x.tipo !== 'intervalo').map((x) => {
          const p = x.p ? estado.programas[x.p] : null;
          const agora = estado.minuto >= x.ini && estado.minuto < x.fim;
          return (
            <div key={x.ini} className={`agenda-linha ${agora ? 'agora' : ''}`}>
              <b>{hhmm(x.ini)}</b>
              <span>{p ? `${GENEROS[p.genero].emoji} ${p.titulo}${x.parte ? ' (continua)' : ''}` : `📼 Local (${duracaoTexto(x.fim - x.ini)})`}</span>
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
