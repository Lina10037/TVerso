import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { dinheiro } from '../../jogo/dados';
import { ampliarLaboratorio, cancelarPesquisa, fator, jogadorDe, mudarPesquisadores, pesquisar } from '../../jogo/motor';
import { AREAS, MAX_PESQUISADORES, SALARIO_PESQUISADOR, TEC, TECNOLOGIAS, custoNivelLab, disponivel, pontosPorHora, type Area } from '../../jogo/pesquisa';
import Fundar from './Fundar';

const EFEITO_TEXTO: Record<string, (v: number) => string> = {
  audiencia: (v) => `+${Math.round(v * 100)}% audiência`, qualidadeCasa: (v) => `+${v} qualidade (casa)`, qualidadeEstudio: (v) => `+${v} nota (estúdio)`,
  cobertura: (v) => `+${Math.round(v * 100)}% cobertura`, assinantes: (v) => `+${Math.round(v * 100)}% assinantes`, nicho: (v) => `+${Math.round(v * 100)}% no público-alvo`,
  comerciais: (v) => `+${Math.round(v * 100)}% comerciais`, jornalismo: (v) => `equipes ${Math.round(v * 100)}% mais rápidas`, plantao: (v) => `+${Math.round(v * 100)}% no plantão`,
  custoProducao: (v) => `−${Math.round(v * 100)}% custo da casa`, pesquisa: (v) => `+${Math.round(v * 100)}% velocidade`, esporte: (v) => `+${Math.round(v * 100)}% esporte/doc.`,
};

/** Laboratório de pesquisa: árvore de tecnologia (câmeras, sinal, nicho, áudio, jornalismo, comercial, estúdio). */
export default function Laboratorio() {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  const eu = jogadorDe(estado);
  const l = estado.pesquisa || { nivel: 1, pesquisadores: 1, feitas: [] as string[] };
  const f = fator(estado);
  const atual = l.atual ? TEC[l.atual.id] : null;
  const pph = pontosPorHora({ ...estado, pesquisa: l });
  const fazer = (fn: Parameters<typeof agir>[0], ok?: string) => setMsg(agir(fn) || ok || null);

  return (
    <div className="laboratorio">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">🔬 Laboratório nível {l.nivel}</small>
          <h2>Pesquisa e tecnologia</h2>
          <p>Pague para começar uma pesquisa; os pesquisadores geram pontos toda hora (em tempo real) até concluir. Tecnologias melhoram câmeras, sinal, nicho, áudio, jornalismo, comerciais e o estúdio. Algumas precisam de outras antes.</p>
          <small>{l.feitas.length}/{TECNOLOGIAS.length} tecnologias · {pph.toFixed(1)} pontos/hora · caixa {dinheiro(eu.caixa)}</small>
        </div>
      </section>
      {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

      <div className="indicadores">
        <div className="indicador">
          <small>Pesquisadores</small><strong>{l.pesquisadores}/{MAX_PESQUISADORES(l.nivel)}</strong>
          <em>{dinheiro(Math.round(SALARIO_PESQUISADOR * f / 1000) * 1000)}/semana cada</em>
          <div className="botoes-linha">
            <button className="botao botao--fantasma" onClick={() => fazer((e) => mudarPesquisadores(e, -1))}>−</button>
            <button className="botao botao--fantasma" onClick={() => fazer((e) => mudarPesquisadores(e, 1))}>＋ Contratar</button>
          </div>
        </div>
        <div className="indicador">
          <small>Laboratório</small><strong>Nível {l.nivel}/5</strong>
          <em>+25% de velocidade por nível</em>
          {l.nivel < 5 && <button className="botao botao--fantasma" onClick={() => fazer(ampliarLaboratorio)}>Ampliar · {dinheiro(Math.round(custoNivelLab(l.nivel) * f / 1000) * 1000)}</button>}
        </div>
        <div className="indicador">
          <small>Pesquisando</small>
          <strong>{atual ? `${atual.emoji} ${atual.nome}` : 'Nada'}</strong>
          {atual && l.atual && (
            <>
              <span className="progresso"><i style={{ width: `${Math.min(100, (l.atual.pontos / atual.pontos) * 100)}%` }} /></span>
              <em>{Math.floor(l.atual.pontos)}/{atual.pontos} pts · ~{pph ? Math.ceil((atual.pontos - l.atual.pontos) / pph) : '∞'} h</em>
              <button className="link-botao" onClick={() => { if (confirm('Cancelar a pesquisa? O dinheiro investido não volta.')) fazer(cancelarPesquisa); }}>cancelar</button>
            </>
          )}
        </div>
      </div>

      {(Object.keys(AREAS) as Area[]).map((area) => (
        <section key={area} className="bloco">
          <h3 className="secao-titulo">{AREAS[area].emoji} {AREAS[area].nome}</h3>
          <div className="tecnologias">
            {TECNOLOGIAS.filter((t) => t.area === area).map((t) => {
              const feita = l.feitas.includes(t.id);
              const andamento = l.atual?.id === t.id;
              const pode = !feita && !andamento && disponivel({ ...estado, pesquisa: l }, t);
              return (
                <div key={t.id} className={`tec ${feita ? 'feita' : andamento ? 'andamento' : pode ? 'pode' : 'travada'}`}>
                  <span className="tec__emoji">{t.emoji}</span>
                  <strong>{t.nome}</strong>
                  <small>{t.desc}</small>
                  <small className="tec__efeito">{Object.entries(t.efeito).map(([k, v]) => EFEITO_TEXTO[k]?.(v as number)).join(' · ')}</small>
                  {t.requer.length > 0 && !feita && <small className="tec__req">Requer: {t.requer.map((r) => `${l.feitas.includes(r) ? '✅' : '🔒'} ${TEC[r]?.nome}`).join(', ')}</small>}
                  {feita ? <em className="selo-mini">✅ concluída</em>
                    : andamento ? <em className="selo-mini">⏳ pesquisando</em>
                      : <button className="botao botao--principal" disabled={!pode || !!l.atual} onClick={() => fazer((e) => pesquisar(e, t.id))}>Pesquisar · {dinheiro(Math.round(t.custo * f / 1000) * 1000)} · {t.pontos} pts</button>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
