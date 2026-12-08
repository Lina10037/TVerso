import { useEffect, useState } from 'react';
import type { Canal, Estado } from '../jogo/tipos';
import { GENEROS, REGIOES, horaTexto } from '../jogo/dados';
import { celulaEm, diaSemana, noAr, slotDaHora, temAberta, temCabo } from '../jogo/motor';
import LogoEmissora from './LogoEmissora';

type TipoTV = 'aberta' | 'cabo';
type Tela = 'canal' | 'menu' | 'guia' | 'noticias' | 'loja';

/** Canais que aparecem em cada tipo de TV. Aberta: só a região. Cabo: o pacote da operadora. */
function canaisDaTV(e: Estado, tipo: TipoTV): Canal[] {
  if (tipo === 'aberta') return e.canais.filter((c) => c.noAr && temAberta(c)).sort((a, b) => a.numero - b.numero);
  return e.canais.filter((c) => c.noAr && temCabo(c) && c.contratoCabo).sort((a, b) => a.numero - b.numero);
}

/** TV ao vivo com controle remoto: CH▲▼, volume, menu, guia e loja de apps. */
export default function TV({ estado }: { estado: Estado }) {
  const [tipo, setTipo] = useState<TipoTV>('aberta');
  const [idx, setIdx] = useState(0);
  const [tela, setTela] = useState<Tela>('canal');
  const [volume, setVolume] = useState(6);
  const [mostrarVol, setMostrarVol] = useState(false);
  const [chiado, setChiado] = useState(false);

  const lista = canaisDaTV(estado, tipo);
  const canal = lista.length ? lista[Math.min(idx, lista.length - 1)] : null;
  const h = estado.hora;
  const slot = slotDaHora(h);
  const aud = slot >= 0 ? estado.audHoje[slot] : null;
  const regiao = REGIOES.find((r) => r.id === estado.regiao)?.nome;

  useEffect(() => {
    if (!chiado) return;
    const t = window.setTimeout(() => setChiado(false), 350);
    return () => window.clearTimeout(t);
  }, [chiado]);
  useEffect(() => {
    if (!mostrarVol) return;
    const t = window.setTimeout(() => setMostrarVol(false), 1500);
    return () => window.clearTimeout(t);
  }, [mostrarVol, volume]);

  const irPara = (i: number) => {
    if (!lista.length) return;
    setIdx((i + lista.length) % lista.length);
    setTela('canal');
    setChiado(true);
  };
  const atualIdx = canal ? lista.indexOf(canal) : 0;
  const mudarVol = (d: number) => { setVolume((v) => Math.max(0, Math.min(10, v + d))); setMostrarVol(true); };
  const trocarTipo = (t: TipoTV) => { setTipo(t); setIdx(0); setTela('canal'); setChiado(true); };

  const atual = canal && noAr(h) ? celulaEm(estado, canal, diaSemana(estado), slot) : null;
  const g = atual ? GENEROS[atual.p.genero] : null;

  let conteudo;
  if (chiado) conteudo = <div className="tv__chiado" />;
  else if (tela === 'menu') {
    conteudo = (
      <div className="tv__menu">
        <b>MENU</b>
        <button onClick={() => setTela('guia')}>📋 Guia de programação</button>
        <button onClick={() => setTela('noticias')}>📰 Notícias</button>
        <button onClick={() => setTela('loja')}>🛍️ Loja de apps</button>
        <button onClick={() => trocarTipo(tipo === 'aberta' ? 'cabo' : 'aberta')}>⚙️ Tipo de TV: {tipo === 'aberta' ? 'Aberta' : 'Cabo'}</button>
        <button onClick={() => setTela('canal')}>↩ Voltar</button>
      </div>
    );
  } else if (tela === 'guia') {
    conteudo = (
      <div className="tv__menu tv__menu--lista">
        <b>GUIA · {horaTexto(h)}</b>
        {lista.length === 0 && <small>Nenhum canal.</small>}
        {lista.map((c, i) => {
          const cel = noAr(h) ? celulaEm(estado, c, diaSemana(estado), slot) : null;
          return (
            <button key={c.id} onClick={() => irPara(i)}>
              <span>{c.numero}</span> {c.nome}: {cel ? `${GENEROS[cel.p.genero].emoji} ${cel.p.titulo}` : 'programação local'}
            </button>
          );
        })}
        <button onClick={() => setTela('menu')}>↩ Menu</button>
      </div>
    );
  } else if (tela === 'noticias') {
    conteudo = (
      <div className="tv__menu tv__menu--lista">
        <b>📰 TVERSO NOTÍCIAS</b>
        {estado.noticias.slice(0, 4).map((n) => <small key={n.id}>• {n.texto}</small>)}
        <button onClick={() => setTela('menu')}>↩ Menu</button>
      </div>
    );
  } else if (tela === 'loja') {
    conteudo = (
      <div className="tv__menu">
        <b>🛍️ LOJA DE APPS</b>
        <div className="tv__apps">
          {['▶️ Streamings', '📦 Redes fechadas', '🌐 Live Web', '🏆 Ranking', '🌦️ Clima', '🎮 Jogos'].map((a) => <span key={a}>{a}</span>)}
        </div>
        <small>Os apps chegam com as funções Streaming e Executivo de Rede.</small>
        <button onClick={() => setTela('menu')}>↩ Menu</button>
      </div>
    );
  } else if (!canal) {
    conteudo = (
      <div className="tv__programa tv__programa--vazio">
        <span className="tv__emoji">📡</span>
        <strong className="tv__titulo">{tipo === 'cabo' ? 'Nenhum canal no pacote' : 'Sem sinal'}</strong>
        <small>{tipo === 'cabo' ? 'Os canais fechados entram quando as emissoras assinam com a operadora.' : 'Nenhuma emissora no ar.'}</small>
      </div>
    );
  } else if (!noAr(h)) {
    conteudo = (
      <div className="tv__barras">
        {['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'].map((c) => <i key={c} style={{ background: c }} />)}
        <b>FORA DO AR · volta às 06:00</b>
      </div>
    );
  } else if (atual && g) {
    conteudo = (
      <div className="tv__programa">
        <span className="tv__emoji">{g.emoji}</span>
        <strong className="tv__titulo">{atual.p.titulo}</strong>
        <small>
          {g.nome}
          {atual.p.formato === 'serie' && ` · Ep. ${Math.min(atual.item.episodio, atual.p.episodios)}/${atual.p.episodios}`}
        </small>
        <span className={`tv__classif c${atual.p.classificacao}`}>{atual.p.classificacao === 0 ? 'L' : atual.p.classificacao}</span>
      </div>
    );
  } else {
    conteudo = (
      <div className="tv__programa tv__programa--vazio">
        <span className="tv__emoji">📼</span>
        <strong className="tv__titulo">Programação local</strong>
        <small>Horário vazio na grade</small>
      </div>
    );
  }

  return (
    <div className="tv">
      <div className="tv__antenas"><span /><span /></div>
      <div className="tv__caixa">
        <div className="tv__tela" style={{ '--cor-canal': canal?.cor || '#333' } as React.CSSProperties}>
          {conteudo}
          {canal && tela === 'canal' && !chiado && (
            <>
              <span className="tv__logo"><LogoEmissora canal={canal} tamanho={26} /></span>
              <span className="tv__aovivo">{noAr(h) ? `● AO VIVO ${horaTexto(h)}` : horaTexto(h)}</span>
              <span className="tv__canalnum">{tipo === 'aberta' ? 'CH' : 'CABO'} {canal.numero}</span>
            </>
          )}
          {mostrarVol && <div className="tv__vol">🔊 {'▮'.repeat(volume)}{'▯'.repeat(10 - volume)}</div>}
          <div className="tv__scan" />
        </div>
        <div className="tv__controle">
          <span className="tv__marca">TVerso</span>
          <div className="tv__tipo">
            <button className={tipo === 'aberta' ? 'ativo' : ''} onClick={() => trocarTipo('aberta')}>ABERTA</button>
            <button className={tipo === 'cabo' ? 'ativo' : ''} onClick={() => trocarTipo('cabo')}>CABO</button>
          </div>
          <div className="tv__par">
            <button onClick={() => irPara(atualIdx + 1)} aria-label="Próximo canal">CH▲</button>
            <button onClick={() => irPara(atualIdx - 1)} aria-label="Canal anterior">CH▼</button>
          </div>
          <div className="tv__par">
            <button onClick={() => mudarVol(1)} aria-label="Aumentar volume">VOL+</button>
            <button onClick={() => mudarVol(-1)} aria-label="Diminuir volume">VOL−</button>
          </div>
          <button className="tv__menubtn" onClick={() => setTela(tela === 'canal' ? 'menu' : 'canal')}>MENU</button>
        </div>
      </div>

      <div className="tv__lista">
        <small className="tv__legenda">{tipo === 'aberta' ? `TV aberta · ${regiao}` : 'Pacote da operadora de cabo'} · {lista.length} canais</small>
        {lista.map((c, i) => {
          const cel = noAr(h) ? celulaEm(estado, c, diaSemana(estado), slot) : null;
          const pts = aud?.[c.id] ?? 0;
          const max = Math.max(1, ...Object.values(aud || {}));
          return (
            <button key={c.id} className={`tv__linha ${canal?.id === c.id ? 'ativo' : ''}`} onClick={() => irPara(i)}>
              <LogoEmissora canal={c} tamanho={30} />
              <span className="tv__info">
                <strong>{c.numero} · {c.nome}{c.jogador && ' (você)'}</strong>
                <small>{noAr(h) ? (cel ? `${GENEROS[cel.p.genero].emoji} ${cel.p.titulo}` : '📼 Programação local') : 'Fora do ar'}</small>
                <span className="tv__barra"><i style={{ width: `${(pts / max) * 100}%`, background: c.cor }} /></span>
              </span>
              <span className="tv__pts">{pts.toFixed(1)}<small>pts</small></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
