import { Link } from 'react-router-dom';
import TV from '../../components/TV';
import Fundar from './Fundar';
import Implantacao from './Implantacao';
import LogoEmissora from '../../components/LogoEmissora';
import SeletorPublico from '../../components/SeletorPublico';
import SeletorOperadora from '../../components/SeletorOperadora';
import ExpandirSinal from '../../components/ExpandirSinal';
import { useJogo } from '../../jogo/JogoContext';
import { FAIXAS, HORAS, REGIOES, dinheiro } from '../../jogo/dados';
import { dataTexto } from '../../jogo/tempo';
import { MIN_GRADE, NOME_TIPO, definirPublico, horasProgramadas, jogadorDe, temAberta, temCabo } from '../../jogo/motor';

export default function Central() {
  const { estado, apagar, agir } = useJogo();
  if (!estado) return <Fundar />;

  const eu = jogadorDe(estado);
  const audAgora = estado.audAgora;
  const ranking = audAgora ? [...estado.canais].sort((a, b) => (audAgora[b.id] || 0) - (audAgora[a.id] || 0)) : [];
  const posicao = ranking.findIndex((c) => c.jogador) + 1;
  const mediaSemana = eu.horasMedidas ? eu.somaPontos / eu.horasMedidas : 0;
  const semGrade = horasProgramadas(estado, eu) * 60 < MIN_GRADE;
  const parcial = estado.acumHora.n ? Object.fromEntries(Object.entries(estado.acumHora.soma).map(([k, v]) => [k, v / estado.acumHora.n])) : null;

  return (
    <div className="central">
      {estado.falido && (
        <div className="modal">
          <div className="modal__caixa">
            <h2>💸 Falência</h2>
            <p>O caixa da {eu.nome} passou de R$ 2 milhões negativos e a emissora saiu do ar.</p>
            <button className="botao botao--principal" onClick={apagar}>Fundar nova emissora</button>
          </div>
        </div>
      )}

      <div className="central__marca">
        <LogoEmissora canal={eu} tamanho={44} />
        <div>
          <strong>{eu.nome}</strong>
          <small>{NOME_TIPO[eu.tipo]}{eu.numero ? ` · canal ${eu.numero}` : ''} · {REGIOES.find((r) => r.id === estado.regiao)?.nome}</small>
        </div>
        <span className={`selo ${eu.noAr ? '' : 'selo--vermelho'}`}>{eu.noAr ? '● NO AR' : 'FORA DO AR'}</span>
      </div>
      <SeletorOperadora />
      {eu.noAr && <ExpandirSinal />}
      {eu.tipo === 'cabo' && <SeletorPublico tipo={eu.tipo} publico={eu.publico} onMudar={(p) => agir((e) => definirPublico(e, p))} />}

      {!eu.noAr && <Implantacao />}

      <div className="central__topo">
        <TV estado={estado} />

        <div className="central__lado">
          <div className="indicadores indicadores--2">
            <div className="indicador"><small>Caixa</small><strong className={eu.caixa < 0 ? 'neg' : ''}>{dinheiro(eu.caixa)}</strong></div>
            <div className="indicador"><small>Audiência agora</small><strong>{(audAgora?.[eu.id] ?? 0).toFixed(1)} pts</strong>{posicao > 0 && <em>{posicao}º lugar</em>}</div>
            <div className="indicador"><small>Média da semana</small><strong>{mediaSemana.toFixed(1)} pts</strong></div>
            <div className="indicador"><small>Prestígio</small><strong>{Math.round(eu.prestigio)}</strong></div>
            {temAberta(eu) && <div className="indicador"><small>Cobertura do sinal</small><strong>{Math.round(eu.cobertura * 100)}%</strong></div>}
            {temCabo(eu) && <div className="indicador"><small>Assinantes</small><strong>{eu.assinantes.toFixed(2)} mi</strong><em>{Math.round((eu.assinantes / estado.pop) * 100)}% da região</em></div>}
            <div className="indicador"><small>Contratos ativos</small><strong>{eu.contratos.length}</strong></div>
          </div>

          {eu.noAr && semGrade && (
            <Link to="/painel/grade" className="alerta">
              ⚠️ Sua grade tem pouca programação. Horário sem programa quase não dá audiência: toque para montar a grade.
            </Link>
          )}

          {estado.evento && <div className="alerta alerta--info">📢 {estado.evento.texto}</div>}

          <div className="bloco">
            <h3 className="secao-titulo">📊 Audiência de hoje ({dataTexto(estado.dia)})</h3>
            <div className="grafico">
              {HORAS.map((h) => {
                const reg = h === estado.hora ? parcial : estado.audHoje[h];
                const max = 12;
                return (
                  <div key={h} className={`grafico__col ${h === estado.hora ? 'agora' : ''}`} title={`${h}h`}>
                    <div className="grafico__barras">
                      {estado.canais.map((c) => (
                        <i key={c.id} style={{ height: `${Math.min(100, ((reg?.[c.id] || 0) / max) * 100)}%`, background: c.cor, opacity: c.jogador ? 1 : 0.45 }} />
                      ))}
                    </div>
                    <small>{h}</small>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="duas-colunas">
        <section className="bloco">
          <h3 className="secao-titulo">📰 Últimas notícias</h3>
          <ul className="noticias">
            {estado.noticias.slice(0, 8).map((n) => (
              <li key={n.id} className={`noticia noticia--${n.tipo}`}>
                <small>{dataTexto(n.dia, false)} · {String(n.hora).padStart(2, '0')}h</small>
                {n.texto}
              </li>
            ))}
          </ul>
        </section>
        <section className="bloco">
          <h3 className="secao-titulo">🤝 Patrocínios em andamento</h3>
          {eu.contratos.length === 0 ? (
            <div className="vazio">Nenhum contrato. <Link to="/painel/publicidade" className="link">Ver ofertas de anunciantes →</Link></div>
          ) : (
            <ul className="contratos">
              {eu.contratos.map((k) => (
                <li key={k.id}>
                  <div><strong>{k.anunciante}</strong><small>{FAIXAS[k.faixa].nome} · mín. {k.minPontos} pts · vence {dataTexto(k.prazoDia, false)}</small></div>
                  <span className="progresso"><i style={{ width: `${(k.feitos / k.total) * 100}%` }} /></span>
                  <small>{k.feitos}/{k.total}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
