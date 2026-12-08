import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useJogo } from '../../jogo/JogoContext';
import { GENEROS, REGIOES, dinheiro } from '../../jogo/dados';
import { agoraAbs, diaSemana, enviarEquipe, itemNoMinuto, jogadorDe, temAberta } from '../../jogo/motor';
import { linhaNoTempo } from '../../jogo/roteiro';
import { espectadores, pessoasTexto } from '../../jogo/reacoes';
import { minhaRede, sinalDe } from '../../jogo/redes';
import { EQUIPES } from '../../jogo/plantao';
import { dataTexto, hhmm } from '../../jogo/tempo';
import { destravar, mudarSom, prefsSom } from '../../jogo/som';
import LogoEmissora from '../LogoEmissora';

function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Mini TV no celular: assiste qualquer canal com legenda. */
export function AppTV() {
  const { estado } = useJogo();
  const [i, setI] = useState(0);
  const [, setT] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setT((x) => x + 1), 1000); return () => window.clearInterval(t); }, []);
  if (!estado) return <div><div className="app-cab app-cab--tv">📺 TV</div><p className="app-vazio">Sem jogo aberto.</p></div>;
  const canais = estado.canais.filter((c) => c.noAr);
  if (!canais.length) return <div><div className="app-cab app-cab--tv">📺 TV</div><p className="app-vazio">Nenhum canal no ar.</p></div>;
  const c = canais[((i % canais.length) + canais.length) % canais.length];
  const d = diaSemana(estado);
  const m = estado.minuto;
  const pos = itemNoMinuto(estado, c, d, m);
  const seg = new Date().getSeconds();
  const linha = pos?.p && pos.item && pos.it.tipo === 'prog' ? linhaNoTempo(estado, pos.p, pos.tr.ep ?? Math.max(1, pos.item.episodio - 1), ((pos.tr.parte || 0) + (m - pos.ini)) * 60 + seg, pos.p.duracao * 60) : null;
  const sinal = sinalDe(estado, c, temAberta(c) ? 'aberta' : 'cabo');
  return (
    <div>
      <div className="app-cab app-cab--tv">📺 TV ao vivo</div>
      <div className="mini-tv" style={{ '--cor-canal': c.cor } as React.CSSProperties}>
        <div className="mini-tv__tela">
          <span className="mini-tv__logo"><LogoEmissora canal={c} tamanho={20} /></span>
          <span className="mini-tv__sinal">📶 {sinal.pct}%</span>
          <span className="mini-tv__emoji">{pos?.it.tipo === 'intervalo' ? '📺' : pos?.p ? GENEROS[pos.p.genero].emoji : '📼'}</span>
          <b>{pos?.it.tipo === 'intervalo' ? 'Intervalo' : pos?.p?.titulo || 'Programação local'}</b>
          {linha && <small className="mini-tv__sub">{linha.tipo === 'fala' ? <><b>{linha.quem}:</b> {linha.texto}</> : linha.texto}</small>}
        </div>
        <div className="mini-tv__controle">
          <button onClick={() => setI(i - 1)}>◀ CH</button>
          <span>{c.numero} · {c.nome}<br /><small>👀 {pessoasTexto(espectadores(estado, estado.audAgora?.[c.id] ?? 0))} · {(estado.audAgora?.[c.id] ?? 0).toFixed(1)} pts</small></span>
          <button onClick={() => setI(i + 1)}>CH ▶</button>
        </div>
      </div>
    </div>
  );
}

/** Central de alertas: plantão, contratos, operadora, notícias. */
export function AppAlertas({ onIr }: { onIr: (rota: string) => void }) {
  const { estado, agir } = useJogo();
  if (!estado) return <div><div className="app-cab app-cab--alertas">🔔 Alertas</div><p className="app-vazio">Sem jogo aberto.</p></div>;
  const agora = agoraAbs(estado);
  const pl = estado.redacao?.ativo;
  const vencendo = (estado.contratosLic || []).filter((k) => k.status === 'ativo' && k.licenciado.jogador && k.fim - estado.dia <= 5);
  const renovar = (estado.contratosLic || []).filter((k) => k.pedidoRenovacao && k.status === 'vencido');
  const eu = estado.canais.find((c) => c.jogador);
  const op = eu?.operadora ? estado.redes?.find((r) => r.id === eu.operadora) : null;
  const falhaOp = op?.evento && op.evento.ate > agora ? op.evento : null;
  const mr = minhaRede(estado);
  const falhaMinha = mr?.evento && mr.evento.ate > agora ? mr.evento : null;
  const ruins = estado.noticias.filter((n) => n.tipo === 'ruim').slice(0, 5);
  return (
    <div>
      <div className="app-cab app-cab--alertas">🔔 Alertas</div>
      <div className="app-lista">
        {pl && !pl.equipe && (
          <div className="alerta-cel alerta-cel--urgente">
            <b>🚨 PLANTÃO · {pl.emoji} {pl.titulo}</b>
            <small>Esfria em {Math.max(0, pl.expira - agora)} min</small>
            <button className="app-botao" onClick={() => agir((e) => enviarEquipe(e, 'completa'))}>{EQUIPES.completa.emoji} Mandar equipe completa</button>
          </div>
        )}
        {pl?.equipe && <div className="alerta-cel"><b>{EQUIPES[pl.equipe.tipo].emoji} Equipe a caminho</b><small>chega em {Math.max(0, pl.equipe.chega - agora)} min · {pl.titulo}</small></div>}
        {falhaOp && <div className="alerta-cel alerta-cel--urgente"><b>📡 {falhaOp.emoji} {falhaOp.titulo} na {op!.nome}</b><small>Seu canal está fora do ar para os assinantes dela.</small></div>}
        {falhaMinha && <div className="alerta-cel alerta-cel--urgente"><b>🛰️ {falhaMinha.emoji} {falhaMinha.titulo} na sua rede</b><button className="app-botao" onClick={() => onIr('/painel')}>Abrir a rede</button></div>}
        {vencendo.map((k) => <div key={k.id} className="alerta-cel"><b>⏳ Contrato vence em {k.fim - estado.dia} dia(s)</b><small>{k.titulo} · {k.licenciante.nome}</small><button className="app-botao" onClick={() => onIr('/painel/contratos')}>Renovar</button></div>)}
        {renovar.map((k) => <div key={k.id} className="alerta-cel"><b>🔁 {k.licenciado.nome} quer renovar</b><small>{k.titulo} · {dinheiro(k.pedidoRenovacao!)}</small><button className="app-botao" onClick={() => onIr('/painel/contratos')}>Negociar</button></div>)}
        {estado.cerimoniaNova && <div className="alerta-cel"><b>🏆 Tapete Vermelho aconteceu!</b><button className="app-botao" onClick={() => onIr('/painel/tapete-vermelho')}>Assistir</button></div>}
        {ruins.map((n) => <div key={n.id} className="noticia noticia--ruim"><small>{dataTexto(n.dia, false)} · {String(n.hora).padStart(2, '0')}h</small>{n.texto}</div>)}
        {!pl && !falhaOp && !falhaMinha && !vencendo.length && !renovar.length && !estado.cerimoniaNova && !ruins.length && <p className="app-vazio">Tudo tranquilo por aqui ✨</p>}
      </div>
    </div>
  );
}

/** Audiência ao vivo de todos os canais. */
export function AppAudiencia() {
  const { estado } = useJogo();
  if (!estado) return <div><div className="app-cab app-cab--audiencia">📈 Audiência</div><p className="app-vazio">Sem jogo aberto.</p></div>;
  const aud = estado.audAgora || {};
  const lista = estado.canais.filter((c) => c.noAr).sort((a, b) => (aud[b.id] || 0) - (aud[a.id] || 0));
  const max = Math.max(1, ...lista.map((c) => aud[c.id] || 0));
  return (
    <div>
      <div className="app-cab app-cab--audiencia">📈 Audiência · {hhmm(estado.minuto)}</div>
      <div className="app-lista">
        {lista.map((c, i) => (
          <div key={c.id} className={`aud-cel ${c.jogador ? 'eu' : ''}`}>
            <b>{i + 1}º</b>
            <LogoEmissora canal={c} tamanho={26} />
            <span><strong>{c.nome}</strong><i style={{ width: `${((aud[c.id] || 0) / max) * 100}%`, background: c.cor }} /></span>
            <em>{(aud[c.id] || 0).toFixed(1)}<small> · {pessoasTexto(espectadores(estado, aud[c.id] || 0))}</small></em>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Previsão do tempo da região (chuva atrapalha o sinal aberto). */
export function AppClima() {
  const { estado } = useJogo();
  const regiao = estado?.regiao || 'rj';
  const nome = REGIOES.find((r) => r.id === regiao)?.nome || '';
  const dia = estado?.dia || Math.floor(Date.now() / 86_400_000);
  const dias = [0, 1, 2, 3, 4].map((k) => {
    const s = semente(`${regiao}:${dia + k}`);
    const tipo = ['☀️ Sol', '⛅ Nublado', '🌧️ Chuva', '⛈️ Temporal', '🌤️ Sol entre nuvens'][s % 5];
    return { dia: dia + k, tipo, max: 22 + (s % 14), min: 14 + ((s >>> 4) % 8) };
  });
  const evento = estado?.evento?.texto;
  return (
    <div>
      <div className="app-cab app-cab--clima">🌦️ Clima · {nome}</div>
      <div className="app-lista">
        <div className="clima-hoje"><span>{dias[0].tipo.split(' ')[0]}</span><b>{dias[0].max}°</b><small>{dias[0].tipo.split(' ').slice(1).join(' ')} · mín {dias[0].min}°</small></div>
        {evento && <p className="app-rotulo">📰 {evento}</p>}
        {/chuva|temporal/i.test(dias[0].tipo) && <p className="app-rotulo">⚠️ Chuva enfraquece o sinal da TV aberta e pode derrubar a rede de cabo.</p>}
        {dias.slice(1).map((x) => <div key={x.dia} className="agenda-linha"><b>{dataTexto(x.dia, false).split(',')[0]}</b><span>{x.tipo} · {x.min}°–{x.max}°</span></div>)}
      </div>
    </div>
  );
}

/** Música e sons do jogo. */
export function AppMusica() {
  const [, setV] = useState(0);
  const p = prefsSom();
  const mudar = (x: Parameters<typeof mudarSom>[0]) => { destravar(); mudarSom(x); setV((v) => v + 1); };
  return (
    <div>
      <div className="app-cab app-cab--musica">🎵 Som</div>
      <div className="app-lista">
        <div className="musica-cel">
          <span className={p.musica ? 'girando' : ''}>💿</span>
          <b>TVerso Lo-fi Rádio</b>
          <small>{p.musica ? 'Tocando agora' : 'Pausado'}</small>
          <button className="app-botao" onClick={() => mudar({ musica: !p.musica })}>{p.musica ? '⏸ Pausar música' : '▶️ Tocar música'}</button>
          <label>Volume da música<input type="range" min={0} max={1} step={0.05} value={p.volMusica} onChange={(e) => mudar({ volMusica: +e.target.value })} /></label>
          <button className="app-botao" onClick={() => mudar({ efeitos: !p.efeitos })}>{p.efeitos ? '🔇 Desligar sons da TV' : '🔊 Ligar sons da TV'}</button>
          <label>Volume dos sons<input type="range" min={0} max={1} step={0.05} value={p.volEfeitos} onChange={(e) => mudar({ volEfeitos: +e.target.value })} /></label>
        </div>
      </div>
    </div>
  );
}

/** Resumo para os widgets da tela inicial. */
export function useResumoCelular() {
  const { estado } = useJogo();
  if (!estado) return null;
  const eu = estado.canais.find((c) => c.jogador);
  const rede = minhaRede(estado);
  const agora = agoraAbs(estado);
  const alertas = (estado.redacao?.ativo && !estado.redacao.ativo.equipe ? 1 : 0)
    + (estado.contratosLic || []).filter((k) => (k.status === 'ativo' && k.licenciado.jogador && k.fim - estado.dia <= 5) || (k.pedidoRenovacao && k.status === 'vencido')).length
    + (rede?.evento && rede.evento.ate > agora ? 1 : 0) + (estado.cerimoniaNova ? 1 : 0);
  if (!eu) return { alertas };
  const pos = itemNoMinuto(estado, eu, diaSemana(estado), estado.minuto);
  const pts = estado.audAgora?.[eu.id] || 0;
  const ranking = estado.canais.filter((c) => c.noAr).sort((a, b) => (estado.audAgora?.[b.id] || 0) - (estado.audAgora?.[a.id] || 0)).findIndex((c) => c.id === eu.id) + 1;
  return {
    alertas,
    canal: eu,
    noAr: eu.noAr,
    agora: pos?.p && pos.it.tipo === 'prog' ? pos.p.titulo : pos?.it.tipo === 'intervalo' ? 'Intervalo' : 'Programação local',
    pts, pessoas: pessoasTexto(espectadores(estado, pts)), ranking,
    caixa: rede && !eu.noAr ? rede.caixa : jogadorDe(estado).caixa,
    sinal: eu.noAr ? sinalDe(estado, eu, temAberta(eu) ? 'aberta' : 'cabo').pct : null,
  };
}
