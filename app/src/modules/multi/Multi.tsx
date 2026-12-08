import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo';
import LogoEmissora, { lerLogo } from '../../components/LogoEmissora';
import Fundar from '../rede/Fundar';
import { useAuth } from '../../services/auth';
import PilotosAVenda from './PilotosAVenda';
import AreaProdutora, { type SecaoProdutora } from '../produtora/AreaProdutora';
import { FonteProvider } from '../produtora/fonte';
import { NUMEROS_CANAL, REGIOES, TRANSMISSORES, bonusConcessao, dinheiro, precoConcessao, CARREGAMENTO_CABO } from '../../jogo/dados';
import { NOME_TIPO } from '../../jogo/motor';
import { supabase, traduzirErro, type EmissoraOnline } from '../../services/supabase';

const fatorDe = (regiao: string) => (REGIOES.find((r) => r.id === regiao)?.pop || 13) / 13;
const mil = (v: number) => Math.round(v / 1000) * 1000;

/** Modo multiplayer: conta, emissora no servidor e o mundo da região. */
export default function Multi({ onTrocarModo }: { onTrocarModo: () => void }) {
  const navigate = useNavigate();
  const { sessao, perfil, sair: sairConta } = useAuth();
  const [carregando, setCarregando] = useState(true);
  const usuario = perfil?.usuario || '';
  const [minha, setMinha] = useState<EmissoraOnline | null>(null);
  const [regiao, setRegiao] = useState<EmissoraOnline[]>([]);
  const [donos, setDonos] = useState<Record<string, string>>({});
  const [total, setTotal] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [papel, setPapelEstado] = useState<'emissora' | 'produtora'>(() => {
    try { return localStorage.getItem('tverso.multi.papel') === 'produtora' ? 'produtora' : 'emissora'; } catch { return 'emissora'; }
  });
  const setPapel = (x: 'emissora' | 'produtora') => { setPapelEstado(x); try { localStorage.setItem('tverso.multi.papel', x); } catch { /* ignora */ } };
  const [secaoProd, setSecaoProd] = useState<SecaoProdutora>('inicio');

  const carregar = useCallback(async () => {
    if (!sessao) return;
    const uid = sessao.user.id;
    const { data: eu, error } = await supabase.from('emissoras').select('*').eq('dono', uid).maybeSingle();
    setCarregando(false);
    if (error) { setMsg(traduzirErro(error.message)); return; }
    setMinha((eu as EmissoraOnline) || null);
    const { count } = await supabase.from('emissoras').select('id', { count: 'exact', head: true });
    setTotal(count || 0);
    if (eu) {
      const { data: vizinhas } = await supabase.from('emissoras').select('*').eq('regiao', (eu as EmissoraOnline).regiao).order('criado_em');
      const lista = (vizinhas as EmissoraOnline[]) || [];
      setRegiao(lista);
      const ids = [...new Set(lista.map((x) => x.dono))];
      if (ids.length) {
        const { data: perfis } = await supabase.from('perfis').select('id, usuario').in('id', ids);
        setDonos(Object.fromEntries((perfis || []).map((p) => [p.id, p.usuario])));
      }
    }
  }, [sessao]);

  useEffect(() => {
    carregar();
    if (!sessao) return;
    const id = window.setInterval(carregar, 20000);
    return () => window.clearInterval(id);
  }, [carregar, sessao]);

  const rpc = async (nome: string, args: Record<string, unknown> = {}, ok = 'Feito!') => {
    setMsg(null);
    const { error } = await supabase.rpc(nome, args);
    if (error) setMsg(traduzirErro(error.message));
    else { setMsg(ok); await carregar(); }
  };


  const trocarLogo = async (arquivo?: File) => {
    if (!arquivo || !minha) return;
    try {
      const logo = await lerLogo(arquivo);
      const { error } = await supabase.from('emissoras').update({ logo }).eq('id', minha.id);
      if (error) throw error;
      await carregar();
    } catch (e) { setMsg(traduzirErro((e as Error).message)); }
  };

  let corpo;
  if (carregando) corpo = <div className="vazio">Conectando ao servidor…</div>;
  else if (!sessao) corpo = <div className="vazio">Faça login para jogar online.</div>;
  else if (!minha) {
    corpo = (
      <Fundar onFundar={async (cfg) => {
        const { error } = await supabase.rpc('fundar_emissora', { p_nome: cfg.nome, p_cor: cfg.cor, p_logo: cfg.logo || null, p_tipo: cfg.tipo, p_regiao: cfg.regiao });
        if (error) return traduzirErro(/emissoras_nome_unico/.test(error.message) ? 'Já existe uma emissora com esse nome.' : error.message);
        await carregar();
        return null;
      }} />
    );
  } else {
    const f = fatorDe(minha.regiao);
    const ocupados = new Set(regiao.filter((x) => x.concessao).map((x) => x.numero));
    const livres = NUMEROS_CANAL.filter((n) => !ocupados.has(n));
    const temAberta = minha.tipo !== 'cabo';
    const temCabo = minha.tipo !== 'aberta';
    const nomeRegiao = REGIOES.find((r) => r.id === minha.regiao)?.nome;

    corpo = (
      <div className="central">
        <div className="central__marca">
          <label className="logo-trocar" title="Trocar logo">
            <LogoEmissora canal={{ nome: minha.nome, cor: minha.cor, logo: minha.logo || undefined }} tamanho={48} />
            <input type="file" accept="image/*" hidden onChange={(e) => trocarLogo(e.target.files?.[0])} />
          </label>
          <div>
            <strong>{minha.nome}</strong>
            <small>{NOME_TIPO[minha.tipo]}{minha.numero ? ` · canal ${minha.numero}` : ''} · {nomeRegiao} · @{usuario}</small>
          </div>
          <span className={`selo ${minha.no_ar ? '' : 'selo--vermelho'}`}>{minha.no_ar ? '● NO AR' : 'FORA DO AR'}</span>
        </div>

        <div className="indicadores">
          <div className="indicador"><small>Caixa</small><strong>{dinheiro(minha.caixa)}</strong></div>
          <div className="indicador"><small>Prestígio</small><strong>{minha.prestigio}</strong></div>
          <div className="indicador"><small>{temAberta ? 'Cobertura' : 'Assinantes'}</small><strong>{temAberta ? `${Math.round(minha.cobertura * 100)}%` : `${Number(minha.assinantes).toFixed(2)} mi`}</strong></div>
        </div>

        {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

        <section className="implantacao">
          <div className="implantacao__cab">
            <div>
              <span className="selo selo--vermelho">IMPLANTAÇÃO ONLINE</span>
              <h2>Prepare sua emissora</h2>
              <p>Tudo aqui é salvo no servidor. Os canais são disputados com os outros jogadores de {nomeRegiao}: quem compra primeiro, leva.</p>
            </div>
          </div>
          <div className="passos">
            {temAberta && (
              <div className={`passo ${minha.concessao ? 'ok' : ''}`}>
                <h3>{minha.concessao ? '✅' : '1️⃣'} Concessão de canal</h3>
                {minha.concessao ? <p>Você opera o <strong>canal {minha.numero}</strong>.</p> : (
                  <div className="numeros">
                    {livres.map((n) => (
                      <button key={n} className="numero" onClick={() => rpc('comprar_concessao', { p_numero: n }, `Concessão do canal ${n} aprovada!`)}>
                        <strong>{n}</strong>
                        <small>{n <= 13 ? 'VHF' : 'UHF'}{bonusConcessao(n) ? ' +5%' : ''}</small>
                        <small>{dinheiro(mil(precoConcessao(n) * f))}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {temAberta && (
              <div className={`passo ${minha.transmissor ? 'ok' : ''}`}>
                <h3>{minha.transmissor ? '✅' : '2️⃣'} Transmissor</h3>
                {minha.transmissor ? <p>{TRANSMISSORES.find((t) => t.id === minha.transmissor)?.nome}: cobertura de <strong>{Math.round(minha.cobertura * 100)}%</strong>.</p> : (
                  <div className="opcoes-linha">
                    {TRANSMISSORES.map((t) => (
                      <button key={t.id} className="tipo" onClick={() => rpc('comprar_transmissor', { p_id: t.id }, `${t.nome} instalado!`)}>
                        <strong>{t.nome}</strong>
                        <small>Cobertura inicial {Math.round(t.cobertura * 100)}%</small>
                        <b className="preco">{dinheiro(mil(t.preco * f))}</b>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {temCabo && (
              <div className={`passo ${minha.contrato_cabo ? 'ok' : ''}`}>
                <h3>{minha.contrato_cabo ? '✅' : '🛰️'} Operadora de cabo</h3>
                {minha.contrato_cabo ? <p>No pacote com <strong>{Number(minha.assinantes).toFixed(2)} mi</strong> de assinantes.</p> : (
                  <button className="botao botao--principal" onClick={() => rpc('contratar_operadora', {}, 'Contrato com a operadora assinado!')}>
                    Assinar contrato · {dinheiro(mil(CARREGAMENTO_CABO * f))}
                  </button>
                )}
              </div>
            )}
            <div className="passo">
              <h3>📺 Programação e entrar no ar</h3>
              <p>A grade, o mercado de programas e a audiência online chegam na próxima fase. Aí o botão <strong>Colocar no ar</strong> libera.</p>
            </div>
          </div>
        </section>

        <section className="bloco">
          <h3 className="secao-titulo">🌍 Emissoras em {nomeRegiao} ({regiao.length}) · {total} no mundo TVerso</h3>
          <div className="ranking">
            {regiao.map((x) => (
              <div key={x.id} className={`ranking__linha ${x.id === minha.id ? 'eu' : ''}`}>
                <LogoEmissora canal={{ nome: x.nome, cor: x.cor, logo: x.logo || undefined }} tamanho={34} />
                <span className="ranking__nome">
                  <strong>{x.nome}{x.id === minha.id && ' (você)'}</strong>
                  <small>@{donos[x.dono] || '…'} · {NOME_TIPO[x.tipo]}{x.numero ? ` · canal ${x.numero}` : ''} · prestígio {x.prestigio}</small>
                </span>
                <span className={`selo ${x.no_ar ? '' : 'selo--vermelho'}`}>{x.no_ar ? 'NO AR' : 'FORA DO AR'}</span>
              </div>
            ))}
          </div>
          <p className="dica">Chame seus amigos: quem escolher a mesma região vai disputar audiência com você.</p>
        </section>

        {sessao && <PilotosAVenda uid={sessao.user.id} caixa={Number(minha.caixa)} onMudou={carregar} />}
      </div>
    );
  }

  const SECOES_PROD: { id: SecaoProdutora; nome: string }[] = [
    { id: 'inicio', nome: '🏠 Início' }, { id: 'nova', nome: '➕ Nova' }, { id: 'producoes', nome: '🎞️ Produções' },
    { id: 'negociacoes', nome: '🤝 Propostas' }, { id: 'pitches', nome: '📣 Mural' }, { id: 'elenco', nome: '🎭 Talentos' }, { id: 'financas', nome: '💰 Finanças' },
  ];
  if (papel === 'produtora') {
    corpo = (
      <FonteProvider modo="multi">
        <div className="abas">
          {SECOES_PROD.map((x) => <button key={x.id} className={`aba ${secaoProd === x.id ? 'ativo' : ''}`} onClick={() => setSecaoProd(x.id)}>{x.nome}</button>)}
        </div>
        <AreaProdutora key={secaoProd} secao={secaoProd} onIr={setSecaoProd} />
      </FonteProvider>
    );
  }

  return (
    <div className="multi">
      <header className="topo">
        <Logo />
        <div className="topo__titulo">
          <small>Multiplayer · @{usuario}</small>
          <h1>{papel === 'produtora' ? 'Sua produtora' : minha ? 'Sua emissora' : 'Fundar emissora'}</h1>
        </div>
        <div className="papel-multi">
          <button className={papel === 'emissora' ? 'ativo' : ''} onClick={() => setPapel('emissora')}>🏢 Emissora</button>
          <button className={papel === 'produtora' ? 'ativo' : ''} onClick={() => setPapel('produtora')}>🎬 Produtora</button>
        </div>
        <button className="troca-modo" onClick={onTrocarModo} title="Trocar para o single player">🌍 Multi <span>⇄</span> 🕹️ Single</button>
        <button className="botao botao--fantasma" onClick={() => navigate('/modo')}>Modos</button>
        <button className="botao botao--fantasma" onClick={sairConta}>Sair</button>
      </header>
      <main className="principal multi__principal">{corpo}</main>
    </div>
  );
}
