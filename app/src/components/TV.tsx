import { useEffect, useState } from 'react';
import type { Canal, Estado } from '../jogo/tipos';
import { GENEROS, REGIOES } from '../jogo/dados';
import { ANUNCIO, CENARIO_ANUNCIO, categoriaDo, roteiroDoAnuncio, type Anuncio } from '../jogo/anuncios';
import { agoraAbs, diaSemana, itemNoMinuto, pautaDoTrecho, temAberta, temCabo } from '../jogo/motor';
import { itemNoAr } from '../jogo/pauta';
import { HUMORES, comentarioDoSegundo, espectadores, humorPrincipal, pessoasTexto, reacaoAoVivo } from '../jogo/reacoes';
import { linhaNoTempo, roteiroDaMateria, type Linha } from '../jogo/roteiro';
import { ehAoVivo, tipoDePauta } from '../jogo/pauta';
import { porId } from '../jogo/talentos';
import FotoNoticia from './FotoNoticia';
import { sinalDe } from '../jogo/redes';
import { techDe } from '../jogo/dados';
import { duracaoTexto, hhmm } from '../jogo/tempo';
import LogoEmissora from './LogoEmissora';
import { chiado as somChiado, silenciarTV, tocarAmbiente, volumeDaTV, type Ambiente } from '../jogo/som';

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
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  const [histCom, setHistCom] = useState<(import('../jogo/reacoes').Comentario & { chave: string })[]>([]);
  useEffect(() => { const t = window.setInterval(() => setAgoraMs(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const seg = Math.floor(agoraMs / 1000);
  const segMin = new Date(agoraMs).getSeconds();

  const lista = canaisDaTV(estado, tipo);
  const canal = lista.length ? lista[Math.min(idx, lista.length - 1)] : null;
  const m = estado.minuto;
  const d = diaSemana(estado);
  const aud = estado.audAgora;
  /** Texto curto do que está passando agora num canal. */
  const resumo = (c: Canal) => {
    const pos = itemNoMinuto(estado, c, d, m);
    if (!pos) return '📼 Programação local';
    if (pos.it.tipo === 'intervalo') return '📺 Intervalo comercial';
    if (pos.it.tipo === 'local' || !pos.p) return '📼 Programação local';
    return `${GENEROS[pos.p.genero].emoji} ${pos.p.titulo}`;
  };
  const regiao = REGIOES.find((r) => r.id === estado.regiao)?.nome;

  useEffect(() => () => silenciarTV(), []);
  useEffect(() => { volumeDaTV(volume / 10); }, [volume]);
  useEffect(() => {
    if (!chiado) return;
    somChiado();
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

  const pos = canal ? itemNoMinuto(estado, canal, d, m) : null;
  const g = pos?.p ? GENEROS[pos.p.genero] : null;
  const prox = canal && pos ? itemNoMinuto(estado, canal, d, pos.fim) : null;
  const proxTexto = prox ? (prox.it.tipo === 'prog' && prox.p ? `${prox.p.titulo} às ${hhmm(prox.ini)}` : prox.it.tipo === 'intervalo' ? `intervalo às ${hhmm(prox.ini)}` : `programação local às ${hhmm(prox.ini)}`) : null;
  const progresso = pos ? ((m - pos.ini + 1) / pos.it.dur) * 100 : 0;

  const ambiente: Ambiente = chiado || tela !== 'canal' || !canal || volume === 0 ? 'nada'
    : pos?.it.tipo === 'intervalo' ? 'intervalo'
    : pos?.it.tipo === 'prog' && pos.p ? pos.p.genero : 'local';
  useEffect(() => { tocarAmbiente(ambiente); }, [ambiente]);

  const reacao = canal ? reacaoAoVivo(estado, canal, d, m) : null;

  // legenda: o roteiro do que está no ar (como não há vídeo, a TV mostra falas e cenário)
  let legenda: Linha | null = null;
  let materiaAtual: { id: string; emoji: string; texto: string; editoria?: string; foto?: string } | null = null;
  let anuncioAtual: Anuncio | null = null;
  if (canal && pos && pos.it.tipo === 'intervalo') {
    // o comercial que passa agora (segundo a segundo) e a fala do roteiro dele
    const ids = pos.tr.anuncios || [];
    let t = (m - pos.ini) * 60 + segMin;
    for (const id of ids) {
      const a = ANUNCIO[id];
      if (!a) continue;
      if (t < a.segundos) { anuncioAtual = a; break; }
      t -= a.segundos;
    }
    if (!anuncioAtual && ids.length) { anuncioAtual = ANUNCIO[ids[ids.length - 1]]; t = 0; }
    if (anuncioAtual) {
      const linhas = roteiroDoAnuncio(anuncioAtual, anuncioAtual.programa ? estado.programas[anuncioAtual.programa]?.titulo : undefined);
      legenda = linhas[Math.min(linhas.length - 1, Math.floor((t / Math.max(1, anuncioAtual.segundos)) * linhas.length))];
    }
  }
  if (canal && pos?.p && pos.item && pos.it.tipo === 'prog') {
    const pauta = tipoDePauta(pos.p) === 'jornal' ? pautaDoTrecho(estado, canal, d, pos.tr.hora) : null;
    if (pauta?.itens.length) {
      // cada matéria fica 15 segundos na tela, com o roteiro do repórter mudando a cada 5
      materiaAtual = pauta.itens[Math.floor(seg / 15) % pauta.itens.length];
      const ap = pos.item.apresentador ? porId(pos.item.apresentador)?.nome.split(' ')[0].toUpperCase() : undefined;
      const linhas = roteiroDaMateria({ id: materiaAtual.id, manchete: materiaAtual.texto, editoria: materiaAtual.editoria || '' }, ap);
      legenda = linhas[Math.min(linhas.length - 1, Math.floor((seg % 15) / 3))];
    } else {
      const slotAtual = canal.grade[d][pos.tr.hora];
      const eps = slotAtual?.tipo === 'programa' ? slotAtual.eps || 1 : 1;
      const t = ((pos.tr.parte || 0) + (m - pos.ini)) * 60 + segMin;
      legenda = linhaNoTempo(estado, pos.p, ehAoVivo(pos.p) ? Math.max(1, pos.item.exibidos) : pos.tr.ep ?? Math.max(1, pos.item.episodio - 1), t, pos.p.duracao * 60 * eps);
    }
  }
  // um comentário novo a cada 20 segundos (os anteriores ficam como estavam, dá tempo de ler)
  const bloco = Math.floor(seg / 20);
  const novo = canal && tela === 'canal' && !chiado ? comentarioDoSegundo(estado, canal, d, m, bloco * 20, legenda, materiaAtual?.texto, anuncioAtual) : null;
  const chaveCom = `${canal?.id}:${bloco}`;
  useEffect(() => {
    setHistCom((h) => {
      if (!novo) return [];
      if (h[0]?.chave === chaveCom) return h;
      const canalMudou = h[0] && !h[0].chave.startsWith(`${canal?.id}:`);
      return [{ ...novo, chave: chaveCom }, ...(canalMudou ? [] : h)].slice(0, 3);
    });
  }, [chaveCom]); // eslint-disable-line react-hooks/exhaustive-deps
  const comentarios = histCom.length ? histCom : novo ? [{ ...novo, chave: chaveCom }] : [];
  const painelReacao = reacao && tela === 'canal' && !chiado ? (
    <div className="tv__reacoes">
      <div className="tv__humores">{HUMORES.map((h, i) => <span key={h} style={{ flexGrow: Math.max(1, reacao.humores[i]) }}>{h} {reacao.humores[i]}%</span>)}</div>
      {comentarios.length > 0 && (
        <ul className="tv__comentarios">
          {comentarios.map((x) => <li key={x.chave}><span>{x.avatar}</span> <b>{x.nome}</b> {x.texto}</li>)}
        </ul>
      )}
      {reacao.critica && <p className="tv__critica"><span>{reacao.critica.avatar}</span> <b>{reacao.critica.autor}</b> <small>({reacao.critica.veiculo})</small>: {reacao.critica.frase}</p>}
    </div>
  ) : null;

  const sinal = canal ? sinalDe(estado, canal, tipo) : null;
  const semSinal = !!sinal && sinal.pct < 12;

  let conteudo;
  if (chiado) conteudo = <div className="tv__chiado" />;
  else if (semSinal && tela === 'canal') {
    conteudo = (
      <div className="tv__programa tv__programa--vazio tv__semsinal">
        <span className="tv__emoji">📡</span>
        <strong className="tv__titulo">SEM SINAL</strong>
        <small>{sinal!.motivo}</small>
        <small>Os assinantes deste canal estão sem imagem agora.</small>
      </div>
    );
  }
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
        <b>GUIA · {hhmm(m)}</b>
        {lista.length === 0 && <small>Nenhum canal.</small>}
        {lista.map((c, i) => (
          <button key={c.id} onClick={() => irPara(i)}>
            <span>{c.numero}</span> {c.nome}: {resumo(c)}
          </button>
        ))}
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
  } else if (pos?.it.tipo === 'intervalo') {
    conteudo = (
      <div className="tv__programa tv__programa--intervalo">
        {anuncioAtual ? (() => {
          const cen = CENARIO_ANUNCIO[categoriaDo(anuncioAtual)];
          const prog = anuncioAtual.programa ? estado.programas[anuncioAtual.programa] : null;
          // fica fixo enquanto o mesmo comercial está no ar (muda só quando troca o comercial)
          const media = canal!.horasMedidas ? canal!.somaPontos / canal!.horasMedidas : aud?.[canal!.id] ?? 0;
          const vendo = espectadores(estado, media);
          const sorte = ((pos.ini * 31 + anuncioAtual.id.length * 17 + anuncioAtual.segundos) % 10) / 20;
          const interessados = Math.round(vendo * anuncioAtual.atencao * 0.004 * (1 + sorte));
          const compraram = Math.round(interessados * (0.04 + anuncioAtual.atencao * 0.05));
          return (
            <>
              <div className="foto-noticia anuncio-figura" style={{ '--cor-foto': cen.cor } as React.CSSProperties} key={anuncioAtual.id}>
                <span className="foto-noticia__fundo">{cen.extras}</span>
                <span className="foto-noticia__principal">{anuncioAtual.emoji}</span>
                <small className="foto-noticia__credito">{prog ? `📣 ${prog.titulo}` : `${anuncioAtual.anunciante} · ${anuncioAtual.produto}`}</small>
              </div>
              <strong className="tv__titulo tv__titulo--anuncio">{prog ? `Chamada: ${prog.titulo}` : anuncioAtual.anunciante}</strong>
              <small>{prog ? '📈 público avisado para mais tarde' : `🛒 ${pessoasTexto(interessados)} interessados agora · ✅ ${pessoasTexto(compraram)} compraram`}</small>
            </>
          );
        })() : (
          <>
            <span className="tv__emoji">📺</span>
            <strong className="tv__titulo">Intervalo comercial</strong>
          </>
        )}
        {pos.p && <small>"{pos.p.titulo}" volta já</small>}
        <span className="tv__progresso"><i style={{ width: `${progresso}%` }} /></span>
        {proxTexto && <small className="tv__aseguir">A seguir: {proxTexto}</small>}
      </div>
    );
  } else if (pos?.it.tipo === 'prog' && pos.p && pos.item && g) {
    conteudo = (
      <div className="tv__programa">
        {materiaAtual
          ? <FotoNoticia emoji={materiaAtual.emoji} editoria={materiaAtual.editoria} foto={materiaAtual.foto} />
          : <span className="tv__emoji">{g.emoji}</span>}
        <strong className="tv__titulo">{pos.p.titulo}</strong>
        <small>
          {g.nome}
          {ehAoVivo(pos.p) ? ` · 🔴 Edição ${new Date(estado.dia * 86_400_000).getUTCFullYear()}-${Math.max(1, pos.item.exibidos)}` : pos.p.formato === 'serie' && ` · Ep. ${pos.tr.ep ?? Math.max(1, Math.min(pos.item.episodio - 1, pos.p.episodios))}/${pos.p.episodios}`}
          {` · ${hhmm(pos.ini)}–${hhmm(pos.fim)} (${duracaoTexto(pos.it.dur)})`}
        </small>
        {materiaAtual ? <small className="tv__pauta tv__pauta--materia" key={materiaAtual.id}>{materiaAtual.emoji} {materiaAtual.texto}</small> : (() => {
          const r = pautaDoTrecho(estado, canal!, d, pos.tr.hora);
          const x = r && itemNoAr(r, (pos.tr.parte || 0) + (m - pos.ini), pos.p.duracao * ((canal!.grade[d][pos.tr.hora] as { eps?: number } | null)?.eps || 1));
          return x ? <small className="tv__pauta">{x.emoji} {pos.p.genero === 'telejornal' ? 'Agora: ' : pos.p.genero === 'bloco_infantil' ? 'No bloco: ' : ''}{x.texto}</small> : null;
        })()}
        <span className="tv__progresso"><i style={{ width: `${progresso}%` }} /></span>
        {proxTexto && <small className="tv__aseguir">A seguir: {proxTexto}</small>}
        <span className={`tv__classif c${pos.p.classificacao}`}>{pos.p.classificacao === 0 ? 'L' : pos.p.classificacao}</span>
      </div>
    );
  } else {
    conteudo = (
      <div className="tv__programa tv__programa--vazio">
        <span className="tv__emoji">📼</span>
        <strong className="tv__titulo">Programação local</strong>
        <small>{pos ? `Até ${hhmm(pos.fim)}` : 'A grade de hoje acabou'}</small>
        {proxTexto && <small className="tv__aseguir">A seguir: {proxTexto}</small>}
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
              <span className="tv__aovivo">● AO VIVO {hhmm(m)} · 👀 {pessoasTexto(espectadores(estado, aud?.[canal.id] ?? 0))}</span>
              <span className="tv__canalnum">{tipo === 'aberta' ? 'CH' : 'CABO'} {canal.numero}</span>
              {sinal && <span className={`tv__sinal ${sinal.pct < 50 ? 'fraco' : ''}`} title={sinal.motivo}>📶 {'▮'.repeat(Math.ceil(sinal.pct / 25))}{'▯'.repeat(4 - Math.ceil(sinal.pct / 25))} {sinal.pct}%</span>}
              {pos?.p && pos.it.tipo === 'prog' && <span className="tv__tech">{techDe(pos.p)}</span>}
            </>
          )}
          {legenda && tela === 'canal' && !chiado && (
            <div className={`tv__sub tv__sub--${legenda.tipo}`} key={legenda.texto}>
              {legenda.tipo === 'cena' ? <>🎬 {legenda.texto}</> : legenda.tipo === 'fala' ? <><b>{legenda.quem}:</b> {legenda.texto}</> : <i>({legenda.texto})</i>}
            </div>
          )}
          {canal?.jogador && tela === 'canal' && !chiado && (estado.redacao?.noArAte || 0) > agoraAbs(estado) && <div className="tv__plantao">🚨 PLANTÃO AO VIVO 🚨</div>}
          {mostrarVol && <div className="tv__vol">🔊 {'▮'.repeat(volume)}{'▯'.repeat(10 - volume)}</div>}
          {sinal && !semSinal && sinal.pct < 60 && tela === 'canal' && !chiado && <div className="tv__chuvisco" style={{ opacity: (60 - sinal.pct) / 70 }} />}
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

      {painelReacao}
      <div className="tv__lista">
        <small className="tv__legenda">{tipo === 'aberta' ? `TV aberta · ${regiao}` : 'Pacote da operadora de cabo'} · {lista.length} canais{sinal ? ` · sinal: ${sinal.motivo}` : ''}</small>
        {lista.map((c, i) => {
          const pts = aud?.[c.id] ?? 0;
          const max = Math.max(1, ...Object.values(aud || {}));
          return (
            <button key={c.id} className={`tv__linha ${canal?.id === c.id ? 'ativo' : ''}`} onClick={() => irPara(i)}>
              <LogoEmissora canal={c} tamanho={30} />
              <span className="tv__info">
                <strong>{c.numero} · {c.nome}{c.jogador && ' (você)'}{c.donoNome && <small> @{c.donoNome}</small>} {humorPrincipal(reacaoAoVivo(estado, c, d, m))}</strong>
                <small>{resumo(c)}</small>
                <span className="tv__barra"><i style={{ width: `${(pts / max) * 100}%`, background: c.cor }} /></span>
              </span>
              <span className="tv__pts">{pts.toFixed(1)}<small>pts · 👀 {pessoasTexto(espectadores(estado, pts))}</small></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
