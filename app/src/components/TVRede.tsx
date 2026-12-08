import { useEffect, useState } from 'react';
import { GENEROS } from '../jogo/dados';
import { diaSemana, itemNoMinuto } from '../jogo/motor';
import { linhaNoTempo } from '../jogo/roteiro';
import { pessoasTexto } from '../jogo/reacoes';
import { chiado as somChiado, silenciarTV, tocarAmbiente } from '../jogo/som';
import type { Rede } from '../jogo/redes';
import type { Estado, Programa } from '../jogo/tipos';
import LogoEmissora from './LogoEmissora';

const NOMES = ['Ana B.', 'Seu Jorge', 'Carla M.', 'Dona Lurdes', 'Edu P.', 'Fê R.', 'Gil T.', 'Helena S.', 'Igor N.', 'Júlia K.', 'Vó Nena', 'Rafa L.'];
const BAIRROS = ['Centro', 'Vila Nova', 'Jardim América', 'Boa Vista', 'Santa Luzia', 'Bela Vista', 'Porto', 'Alto da Serra'];
function semente(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Mensagem do bloco de 20 s: chamados (cabo) ou comentários de assinantes (streaming). */
function mensagem(r: Rede, bloco: number, falha: boolean, titulo?: string) {
  const s = semente(`${r.id}:${bloco}`);
  const nome = NOMES[s % NOMES.length];
  const bairro = BAIRROS[(s >>> 4) % BAIRROS.length];
  const boa = ((s >>> 8) % 5) < r.avaliacao;
  if (r.tipo === 'cabo') {
    if (falha) return `🎫 Chamado #${1000 + (s % 9000)} · ${nome} (${bairro}): sem sinal nenhum aqui!`;
    return boa
      ? [`✅ Técnico concluiu instalação em ${bairro} · ${nome} deu 5 ⭐`, `🎧 Atendimento resolveu em 4 min · ${nome}`, `🧰 Manutenção preventiva em ${bairro}: tudo ok`][s % 3]
      : [`🎫 Chamado #${1000 + (s % 9000)} · ${nome} (${bairro}): canal travando`, `⏳ ${nome} esperando técnico há 2 dias em ${bairro}`, `💸 ${nome} reclamou da fatura`][s % 3];
  }
  if (falha) return `💬 ${nome}: o app não abre de jeito nenhum 😡`;
  return boa
    ? [`💬 ${nome}: maratonando ${titulo || 'tudo'} 🍿`, `💬 ${nome}: que catálogo! 😍`, `💬 ${nome}: imagem linda, zero travamento ✨`][s % 3]
    : [`💬 ${nome}: travou de novo… 😤`, `💬 ${nome}: pouca coisa nova esse mês 😐`, `💬 ${nome}: tá caro pelo que tem 💸`][s % 3];
}

/** TV da operadora (central de monitoramento) ou do streaming (o app passando na TV), com a mesma animação da TV das emissoras. */
export default function TVRede({ estado, rede }: { estado: Estado; rede: Rede }) {
  const [idx, setIdx] = useState(0);
  const [menu, setMenu] = useState(false);
  const [chiado, setChiado] = useState(false);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setAgoraMs(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  useEffect(() => () => silenciarTV(), []);
  useEffect(() => { if (!chiado) return; somChiado(); const t = window.setTimeout(() => setChiado(false), 350); return () => window.clearTimeout(t); }, [chiado]);

  const seg = Math.floor(agoraMs / 1000);
  const agora = estado.dia * 1440 + estado.minuto;
  const ev = rede.evento && rede.evento.ate > agora ? rede.evento : null;
  const sinal = Math.round(rede.qualidade * (ev ? 1 - ev.severidade : 1));
  const cabo = rede.tipo === 'cabo';
  const itens = cabo
    ? rede.pacote.filter((k) => k.incluido)
    : [...rede.catalogo].filter((t) => t.ate >= estado.dia).sort((a, b) => b.qualidade - a.qualidade).slice(0, 20);
  const n = Math.max(1, itens.length);
  const atual = itens[((idx % n) + n) % n];
  const ir = (d: number) => { setIdx((i) => i + d); setMenu(false); setChiado(true); };

  // streaming: o título que está passando vira um "programa" com roteiro de legenda
  // cabo: o canal do pacote passa a programação dele (emissora: a grade real; canal temático: gerada por hora)
  let prog: Programa | null = !cabo && atual && 'genero' in atual ? {
    id: atual.id, titulo: atual.titulo, genero: atual.genero, formato: GENEROS[atual.genero].formato, qualidade: atual.qualidade, ano: 2026,
    duracao: GENEROS[atual.genero].duracao[0], episodios: 10, exibicoes: -1, classificacao: 0, preco: 0,
  } : null;
  let posMin: number | null = null;
  if (cabo && atual && 'nicho' in atual) {
    const canal = atual.emissora ? estado.canais.find((c) => c.id === atual.emissora) : undefined;
    if (canal) {
      const p = itemNoMinuto(estado, canal, diaSemana(estado), estado.minuto);
      if (p?.p && p.it.tipo === 'prog') { prog = p.p; posMin = estado.minuto - p.ini; }
    } else if (atual.generos?.length) {
      const hora = Math.floor(estado.minuto / 60);
      const h = semente(`${atual.id}:${estado.dia}:${hora}`);
      const g = atual.generos[h % atual.generos.length];
      const G = GENEROS[g];
      prog = { id: `${atual.id}:${estado.dia}:${hora}`, titulo: `${G.palavrasA[h % G.palavrasA.length]} ${G.palavrasB[(h >>> 5) % G.palavrasB.length]}`, genero: g, formato: G.formato, qualidade: 50 + (h % 40), ano: 2026, duracao: 60, episodios: 20, exibicoes: -1, classificacao: 0, preco: 0 };
      posMin = estado.minuto % 60;
    }
  }
  const dur = (prog?.duracao || 45) * 60;
  const pos = posMin != null ? Math.min(dur - 1, posMin * 60 + (seg % 60)) : (seg + semente(atual?.id || '')) % dur;
  const legenda = prog && !ev ? linhaNoTempo(estado, prog, 1, pos, dur) : null;
  useEffect(() => { tocarAmbiente(prog && !ev && !menu ? prog.genero : 'nada'); }, [prog?.genero, ev, menu]); // eslint-disable-line react-hooks/exhaustive-deps

  const assistindo = rede.clientes * 1e6 * (cabo ? 0.3 : 0.12) * (ev ? 1 - ev.severidade : 1) / n * (1 + (semente(atual?.id || '') % 10) / 10);
  const bloco = Math.floor(seg / 20);
  const msgs = [0, 1, 2].map((k) => mensagem(rede, bloco - k, !!ev, prog?.titulo));

  let tela;
  if (chiado) tela = <div className="tv__chiado" />;
  else if (menu) {
    tela = cabo ? (
      <div className="tv__menu tv__menu--lista">
        <strong>🗺️ Mapa da rede · {Math.round(rede.cobertura * 100)}% da cidade</strong>
        <div className="mapa-rede">
          {BAIRROS.map((b, i) => {
            const coberto = i < Math.ceil(rede.cobertura * BAIRROS.length);
            const caiu = ev && (semente(`${ev.inicio}:${b}`) % 3 !== 0);
            return <span key={b} className={`mapa-rede__bairro ${!coberto ? 'sem' : caiu ? 'caiu' : 'ok'}`}>{!coberto ? '⬜' : caiu ? '🔴' : '🟢'} {b}</span>;
          })}
        </div>
      </div>
    ) : (
      <div className="tv__menu tv__menu--lista app-stream">
        <strong style={{ color: rede.cor }}>{rede.nome}</strong>
        <div className="app-stream__fileira">
          {itens.slice(0, 8).map((t, i) => 'genero' in t && (
            <button key={t.id} className="app-stream__capa" style={{ background: `linear-gradient(160deg, hsl(${(t.titulo.length * 47) % 360} 55% 35%), #0b0f1a)` }} onClick={() => { setIdx(i); setMenu(false); setChiado(true); }}>
              <span>{GENEROS[t.genero].emoji}</span><small>{t.titulo}</small>
            </button>
          ))}
        </div>
      </div>
    );
  } else if (ev && sinal < 15) {
    tela = (
      <div className="tv__programa tv__programa--vazio tv__semsinal">
        <span className="tv__emoji">{cabo ? '📡' : '⏳'}</span>
        <strong className="tv__titulo">{cabo ? 'SEM SINAL' : 'Carregando…'}</strong>
        <small>{ev.emoji} {ev.titulo}</small>
        <small>Volta em ~{Math.max(1, ev.ate - agora)} min</small>
      </div>
    );
  } else if (!atual) {
    tela = <div className="tv__programa tv__programa--vazio"><span className="tv__emoji">📺</span><strong className="tv__titulo">{cabo ? 'Pacote vazio' : 'Catálogo vazio'}</strong></div>;
  } else if (cabo && 'nicho' in atual) {
    tela = (
      <div className="tv__programa">
        <span className="tv__emoji">{prog ? GENEROS[prog.genero].emoji : atual.emissora ? '📡' : '📺'}</span>
        <strong className="tv__titulo">{prog ? prog.titulo : atual.nome}</strong>
        <small>{atual.nome} · {prog ? GENEROS[prog.genero].nome : atual.nicho}</small>
        {prog && <span className="tv__progresso"><i style={{ width: `${(pos / dur) * 100}%` }} /></span>}
        <small className="tv__pauta">🛰️ Pela rede da {rede.nome} · {pessoasTexto(assistindo)} casas sintonizadas</small>
      </div>
    );
  } else if (prog) {
    tela = (
      <div className="tv__programa app-stream__tocando">
        <span className="tv__emoji">{GENEROS[prog.genero].emoji}</span>
        <strong className="tv__titulo">{prog.titulo}</strong>
        <small>{GENEROS[prog.genero].nome}{'original' in atual && atual.original ? ` · ORIGINAL ${rede.nome.toUpperCase()}` : ''} · nota {prog.qualidade}</small>
        <span className="tv__progresso"><i style={{ width: `${(pos / dur) * 100}%` }} /></span>
      </div>
    );
  }

  return (
    <div className="tv tv--rede">
      <div className="tv__antenas"><span /><span /></div>
      <div className="tv__caixa">
        <div className="tv__tela" style={{ '--cor-canal': rede.cor } as React.CSSProperties}>
          {tela}
          {!chiado && (
            <>
              <span className="tv__logo"><LogoEmissora canal={{ nome: rede.nome, cor: rede.cor, logo: rede.logo }} tamanho={26} /></span>
              <span className="tv__aovivo">{cabo ? `● ${atual && 'nicho' in atual ? atual.nome.toUpperCase() : 'SEU PACOTE'}` : '▶ AO VIVO NO APP'} · 👥 {rede.clientes.toFixed(2)} mi · ⭐ {rede.avaliacao.toFixed(1)}</span>
              <span className={`tv__sinal ${sinal < 50 ? 'fraco' : ''}`}>📶 {'▮'.repeat(Math.max(0, Math.ceil(sinal / 25)))}{'▯'.repeat(Math.max(0, 4 - Math.ceil(sinal / 25)))} {sinal}%</span>
              {!menu && atual && <span className="tv__canalnum">{cabo ? 'CH' : '#'} {((idx % n) + n) % n + 1}/{n}</span>}
            </>
          )}
          {legenda && !chiado && !menu && (
            <div className={`tv__sub tv__sub--${legenda.tipo}`} key={legenda.texto}>
              {legenda.tipo === 'cena' ? <>🎬 {legenda.texto}</> : legenda.tipo === 'fala' ? <><b>{legenda.quem}:</b> {legenda.texto}</> : <i>({legenda.texto})</i>}
            </div>
          )}
          {ev && !chiado && <div className="tv__plantao">{ev.emoji} {ev.titulo.toUpperCase()}</div>}
          {!chiado && sinal < 60 && <div className="tv__chuvisco" style={{ opacity: (60 - sinal) / 70 }} />}
          <div className="tv__scan" />
        </div>
        <div className="tv__controle">
          <span className="tv__marca">{cabo ? 'HEADEND' : 'STREAM'}</span>
          <div className="tv__par">
            <button onClick={() => ir(1)}>{cabo ? 'CH▲' : '⏭'}</button>
            <button onClick={() => ir(-1)}>{cabo ? 'CH▼' : '⏮'}</button>
          </div>
          <button className="tv__menubtn" onClick={() => setMenu(!menu)}>{cabo ? 'MAPA' : 'MENU'}</button>
        </div>
      </div>
      <ul className="tv__comentarios">
        {msgs.map((t, i) => <li key={`${bloco - i}`}>{t}</li>)}
      </ul>
      {!cabo && <p className="tv__critica">👀 {pessoasTexto(assistindo)} assistindo "{prog?.titulo || '—'}" agora no app.</p>}
    </div>
  );
}
