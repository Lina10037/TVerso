import { useJogo } from '../../jogo/JogoContext';
import { nomeDoMes, trofeusDoTalento } from '../../jogo/premios';
import { useMemo, useState } from 'react';
import { dinheiro } from '../../jogo/dados';
import { CATEGORIAS, ESPECIALIDADES, buscarTalentos, type CategoriaTalento, type Especialidade, type Talento } from '../../jogo/talentos';

interface Props {
  categoria: CategoriaTalento;
  especialidadeInicial?: Especialidade;
  /** quando informado, mostra o botão de contratar */
  onEscolher?: (t: Talento) => void;
  /** permite trocar de categoria (página do banco de talentos) */
  trocarCategoria?: boolean;
  prestigio?: number;
}

export function CartaoTalento({ t, acao, prestigio }: { t: Talento; acao?: React.ReactNode; prestigio?: number }) {
  const longe = prestigio !== undefined && prestigio + 15 < t.fama * 0.75;
  const trofeus = trofeusDoTalento(useJogo().estado, t.id);
  return (
    <div className="talento">
      <span className="talento__avatar" style={{ background: `hsl(${(t.nome.charCodeAt(0) * 37) % 360} 55% 40%)` }}>
        {t.nome.split(' ').map((x) => x[0]).join('')}
      </span>
      <div className="talento__info">
        <strong>{t.nome}{trofeus.length > 0 && <em className="selo-mini" title={trofeus.map((x) => `${x.cat.nome} (${nomeDoMes(x.cer.mes)})`).join('\n')}>🏆 ×{trofeus.length}</em>}</strong>
        <small>{CATEGORIAS[t.categoria].nome} · {t.idade} anos · {t.especialidades.map((e) => ESPECIALIDADES[e]).join(', ')}</small>
        <div className="talento__barras">
          <span title="Fama">⭐ <i style={{ width: `${t.fama}%` }} /></span>
          <span title="Talento">🎯 <i style={{ width: `${t.talento}%` }} /></span>
        </div>
      </div>
      <div className="talento__lado">
        <b>{dinheiro(t.cache)}</b>
        <small>por episódio</small>
        {longe && <em className="multa">exige prestígio</em>}
        {acao}
      </div>
    </div>
  );
}

/** Busca no banco de talentos com filtros (elenco, direção, roteiristas…). */
export default function BuscaTalentos({ categoria: inicial, especialidadeInicial, onEscolher, trocarCategoria, prestigio }: Props) {
  const [categoria, setCategoria] = useState<CategoriaTalento>(inicial);
  const [busca, setBusca] = useState('');
  const [especialidade, setEspecialidade] = useState<Especialidade | ''>(especialidadeInicial || '');
  const [genero, setGenero] = useState<'f' | 'm' | ''>('');
  const [cacheMax, setCacheMax] = useState(0);
  const [ordem, setOrdem] = useState<'fama' | 'talento' | 'cache'>('talento');
  const [limite, setLimite] = useState(30);

  const r = useMemo(() => buscarTalentos(categoria, { busca, especialidade, genero, cacheMax, ordem }, limite), [categoria, busca, especialidade, genero, cacheMax, ordem, limite]);

  return (
    <div className="busca-talentos">
      {trocarCategoria && (
        <div className="abas">
          {(Object.keys(CATEGORIAS) as CategoriaTalento[]).map((c) => (
            <button key={c} className={`aba ${c === categoria ? 'ativo' : ''}`} onClick={() => { setCategoria(c); setLimite(30); }}>
              {CATEGORIAS[c].emoji} {CATEGORIAS[c].plural} <small>({CATEGORIAS[c].total.toLocaleString('pt-BR')})</small>
            </button>
          ))}
        </div>
      )}
      <div className="filtros">
        <input placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select value={especialidade} onChange={(e) => setEspecialidade(e.target.value as Especialidade | '')}>
          <option value="">Todas as especialidades</option>
          {(Object.keys(ESPECIALIDADES) as Especialidade[]).map((k) => <option key={k} value={k}>{ESPECIALIDADES[k]}</option>)}
        </select>
        <select value={genero} onChange={(e) => setGenero(e.target.value as 'f' | 'm' | '')}>
          <option value="">Todos</option><option value="f">Mulheres</option><option value="m">Homens</option>
        </select>
        <select value={cacheMax} onChange={(e) => setCacheMax(Number(e.target.value))}>
          <option value={0}>Qualquer cachê</option>
          {[5000, 10000, 20000, 50000, 100000].map((v) => <option key={v} value={v}>até {dinheiro(v)}</option>)}
        </select>
        <select value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}>
          <option value="talento">Mais talentosos</option><option value="fama">Mais famosos</option><option value="cache">Mais baratos</option>
        </select>
      </div>
      <p className="dica">{r.total.toLocaleString('pt-BR')} encontrados. Estrelas famosas só aceitam empresas com prestígio.</p>
      <div className="lista-talentos">
        {r.itens.map((t) => (
          <CartaoTalento key={t.id} t={t} prestigio={prestigio} acao={onEscolher && <button className="botao botao--principal" onClick={() => onEscolher(t)}>Propor</button>} />
        ))}
      </div>
      {r.total > r.itens.length && <button className="botao botao--fantasma" onClick={() => setLimite((l) => l + 30)}>Mostrar mais</button>}
    </div>
  );
}
