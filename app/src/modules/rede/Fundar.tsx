import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';
import { REGIOES, dinheiro, PUBLICOS_CANAL } from '../../jogo/dados';
import type { PublicoCanal, TipoEmissora } from '../../jogo/tipos';
import type { ConfigJogo } from '../../jogo/motor';
import LogoEmissora, { lerLogo } from '../../components/LogoEmissora';

const CORES = ['#2f7bff', '#7b5cff', '#00b8d9', '#3ddc97', '#f5c451', '#ff8a3d', '#e84393', '#ff4d58'];

const TIPOS: { id: TipoEmissora | 'web'; nome: string; desc: string; breve?: boolean }[] = [
  { id: 'aberta', nome: '📡 TV Aberta', desc: 'Comerciais e público grande na região. Precisa de concessão de canal e transmissor. Segue a classificação indicativa.' },
  { id: 'cabo', nome: '🛰️ TV a Cabo', desc: 'Assinaturas toda semana e comerciais menores. Precisa de contrato com a operadora. Sem regras de horário.' },
  { id: 'dupla', nome: '📡🛰️ Dupla', desc: 'Sinal aberto e presença no cabo: comerciais e assinaturas. Custa os dois e segue a classificação da TV aberta.' },
  { id: 'web', nome: '🌐 Live Web / Site', desc: 'Transmissão pela internet.', breve: true },
];

interface Props {
  /** Modo online: envia ao servidor e devolve a mensagem de erro, se houver. */
  onFundar?: (cfg: ConfigJogo) => Promise<string | null>;
}

export default function Fundar({ onFundar }: Props = {}) {
  const { iniciar, pronto } = useJogo();
  const [enviando, setEnviando] = useState(false);
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(CORES[0]);
  const [tipo, setTipo] = useState<TipoEmissora>('aberta');
  const [regiao, setRegiao] = useState('rj');
  const [publico, setPublico] = useState<PublicoCanal>('livre');
  const [logo, setLogo] = useState<string | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const reg = REGIOES.find((r) => r.id === regiao)!;

  const enviarLogo = async (arquivo?: File) => {
    if (!arquivo) return;
    try {
      setLogo(await lerLogo(arquivo));
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  if (!pronto && !onFundar) return <div className="vazio">📡 Carregando seu jogo salvo…</div>;

  return (
    <div className="fundar">
      <div className="fundar__cab">
        <span className="ao-vivo">● NOVA EMISSORA · {onFundar ? 'MULTIPLAYER' : 'SINGLE PLAYER'}</span>
        <h2>Funde sua emissora</h2>
        <p>Ela nasce <strong>fora do ar</strong>: com o saldo inicial você compra o canal, os equipamentos e a programação. {onFundar ? 'Seus concorrentes são outros jogadores da mesma região.' : 'Os rivais da máquina já estão transmitindo.'}</p>
      </div>

      <div className="fundar__marca">
        <label className="logo-upload">
          <LogoEmissora canal={{ nome: nome || 'Nova Emissora', cor, logo }} tamanho={84} />
          <span>{logo ? 'Trocar logo' : 'Enviar logo'}</span>
          <input type="file" accept="image/*" onChange={(e) => enviarLogo(e.target.files?.[0])} hidden />
        </label>
        <div className="fundar__marca-campos">
          <label className="campo">
            <span>Nome da emissora</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Rede Estrela" maxLength={24} />
          </label>
          <div className="campo">
            <span>Cor da marca</span>
            <div className="cores">
              {CORES.map((c) => (
                <button key={c} className={`cor ${c === cor ? 'ativo' : ''}`} style={{ background: c }} onClick={() => setCor(c)} aria-label={c} />
              ))}
            </div>
          </div>
          {logo && <button className="link-botao" onClick={() => setLogo(undefined)}>Remover logo</button>}
        </div>
      </div>
      {erro && <div className="alerta">{erro}</div>}

      <label className="campo">
        <span>Região (a TV aberta só alcança a sua região)</span>
        <select value={regiao} onChange={(e) => setRegiao(e.target.value)}>
          {REGIOES.map((r) => <option key={r.id} value={r.id}>{r.nome} · {r.pop.toLocaleString('pt-BR')} mi de telespectadores</option>)}
        </select>
        <small className="dica">Mercado maior = mais receita, mas tudo custa mais. Saldo inicial em {reg.nome}: <strong>{dinheiro(Math.round(6_000_000 * (reg.pop / 13) / 1000) * 1000)}</strong>.</small>
      </label>

      <div className="campo">
        <span>Tipo de emissora</span>
        <div className="tipos">
          {TIPOS.map((t) => (
            <button key={t.id} className={`tipo ${tipo === t.id ? 'ativo' : ''}`} disabled={t.breve} onClick={() => !t.breve && setTipo(t.id as TipoEmissora)}>
              <strong>{t.nome} {t.breve && <em className="selo-mini">em breve</em>}</strong>
              <small>{t.desc}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="campo">
        <span>Público do canal</span>
        {tipo === 'cabo' ? (
          <div className="tipos tipos--publico">
            {(Object.keys(PUBLICOS_CANAL) as PublicoCanal[]).map((k) => (
              <button key={k} className={`tipo ${publico === k ? 'ativo' : ''}`} onClick={() => setPublico(k)}>
                <strong>{PUBLICOS_CANAL[k].emoji} {PUBLICOS_CANAL[k].nome}</strong>
                <small>{PUBLICOS_CANAL[k].desc}</small>
              </button>
            ))}
          </div>
        ) : (
          <small className="dica">🌈 <strong>Livre.</strong> Canal com sinal aberto é para toda a família: só canais fechados (a cabo) escolhem um público (infantil, adolescente, adulto ou nostálgico).</small>
        )}
      </div>

      <button
        className="botao botao--principal"
        disabled={!nome.trim() || enviando}
        onClick={async () => {
          const cfg = { nome: nome.trim(), cor, tipo, regiao, logo, publico: tipo === 'cabo' ? publico : 'livre' as PublicoCanal };
          if (!onFundar) return iniciar(cfg);
          setEnviando(true);
          const falha = await onFundar(cfg);
          setEnviando(false);
          if (falha) setErro(falha);
        }}
      >
        {enviando ? 'Fundando…' : 'Fundar emissora 🏢'}
      </button>
    </div>
  );
}
