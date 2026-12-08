import { useJogo } from '../../jogo/JogoContext';
import { EQUIPES } from '../../jogo/plantao';
import { agoraAbs, apagarMateria, enviarEquipe, fotoDaMateria, jogadorDe } from '../../jogo/motor';
import FotoNoticia from '../../components/FotoNoticia';
import { lerLogo } from '../../components/LogoEmissora';
import { roteiroDaMateria } from '../../jogo/roteiro';
import { dataTexto } from '../../jogo/tempo';
import Fundar from './Fundar';

/** Redação: plantões, equipes na rua e as matérias da sua reportagem (que podem ser apagadas). */
export default function Redacao() {
  const { estado, agir } = useJogo();
  if (!estado?.canais.some((c) => c.jogador)) return <Fundar />;
  const r = estado.redacao || { ativo: null, materias: [], furos: 0 };
  const agora = agoraAbs(estado);
  const p = r.ativo;
  jogadorDe(estado);
  return (
    <div className="redacao">
      <section className="destaque">
        <div>
          <small className="destaque__rotulo">📰 Redação</small>
          <h2>Jornalismo da emissora</h2>
          <p>Quando acontece algo importante, o alerta de <b>PLANTÃO</b> aparece. Mande uma equipe: se chegar antes da concorrência, é <b>furo</b>: entra ao vivo (audiência sobe na hora), ganha prestígio e a matéria vira exclusiva na pauta do telejornal de hoje e de amanhã.</p>
          <p>Cada matéria tem foto (envie a sua ou use a da agência) e o roteiro do repórter, que aparece como legenda na TV enquanto a notícia está no ar (15 segundos cada).</p>
          <p>Cuidado com matérias <b>polêmicas</b>: se ficarem no ar, podem virar processo. Você pode apagar qualquer matéria.</p>
          <small>{r.furos} furos de reportagem · {r.materias.length} matérias</small>
        </div>
      </section>

      {p ? (
        <section className="bloco plantao-ativo">
          <h3 className="secao-titulo">🚨 Plantão agora</h3>
          <p><b>{p.emoji} {p.titulo}</b></p>
          {p.equipe
            ? <p>{EQUIPES[p.equipe.tipo].emoji} Equipe a caminho: chega em <b>{Math.max(0, p.equipe.chega - agora)} min</b>.</p>
            : (
              <>
                <p>Esfria em {Math.max(0, p.expira - agora)} min. Ninguém foi ainda.</p>
                <div className="botoes-linha">
                  <button className="botao botao--principal" onClick={() => agir((e) => enviarEquipe(e, 'completa'))}>🚐 Mandar equipe completa</button>
                  <button className="botao botao--fantasma" onClick={() => agir((e) => enviarEquipe(e, 'reporter'))}>🎤 Só repórter</button>
                </div>
              </>
            )}
        </section>
      ) : <p className="dica">Nenhum plantão agora. Fique de olho: o alerta aparece em qualquer tela.</p>}

      {(r.noArAte || 0) > agora && <div className="alerta">🔴 Plantão ao vivo na sua emissora por mais {r.noArAte! - agora} min.</div>}

      <section className="bloco">
        <h3 className="secao-titulo">🗂️ Matérias da sua equipe</h3>
        {r.materias.length === 0 && <div className="vazio">Nenhuma matéria ainda.</div>}
        <div className="licencas">
          {r.materias.map((m) => (
            <div key={m.id} className="licenca materia-redacao">
              <label className="materia-redacao__foto" title="Enviar foto da matéria">
                <FotoNoticia emoji={m.emoji} editoria={m.editoria} foto={m.foto} pequena />
                <input type="file" accept="image/*" hidden onChange={async (ev) => { const f = ev.target.files?.[0]; if (f) { const foto = await lerLogo(f); agir((e) => fotoDaMateria(e, m.id, foto)); } }} />
                <small>{m.foto ? 'trocar foto' : '📷 enviar foto'}</small>
              </label>
              <strong>{m.emoji} {m.titulo}</strong>
              <small>{dataTexto(m.dia, false)} · {m.editoria} · qualidade {m.qualidade} · {m.exclusiva ? '⭐ exclusiva' : 'sem exclusividade'}{m.polemica ? ' · ⚠️ polêmica: pode gerar processo' : ''}</small>
              <details className="materia-redacao__roteiro">
                <summary>📝 Roteiro da reportagem</summary>
                {roteiroDaMateria({ id: m.id, manchete: m.titulo, editoria: m.editoria }).map((l, i) => <p key={i}>{l.tipo === 'fala' ? <><b>{l.quem}:</b> {l.texto}</> : <i>{l.texto}</i>}</p>)}
              </details>
              {m.foto && <button className="link-botao" onClick={() => agir((e) => fotoDaMateria(e, m.id, null))}>tirar foto</button>}
              <button className="botao botao--fantasma perigo" onClick={() => { if (confirm(`Apagar a matéria "${m.titulo}"?`)) agir((e) => apagarMateria(e, m.id)); }}>Apagar</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
