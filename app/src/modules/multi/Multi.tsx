import NavMovel, { separar } from '../../components/NavMovel';
import { useMobile } from '../../hooks/useMobile';
import ProtecaoErro from '../../components/ProtecaoErro';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo';
import Fundar from '../rede/Fundar';
import { useAuth } from '../../services/auth';
import EmissoraMulti from './EmissoraMulti';
import RedeMulti from './RedeMulti';
import type { EmissoraServidor } from '../../jogo/multi';
import BotaoSom from '../../components/BotaoSom';
import AreaProdutora, { type SecaoProdutora } from '../produtora/AreaProdutora';
import { FonteProvider } from '../produtora/fonte';
import { supabase, traduzirErro, type EmissoraOnline } from '../../services/supabase';


type Papel = 'emissora' | 'produtora' | 'rede';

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
  const [papel, setPapelEstado] = useState<Papel>(() => {
    try { const v = localStorage.getItem('tverso.multi.papel'); return v === 'produtora' || v === 'rede' ? v : 'emissora'; } catch { return 'emissora'; }
  });
  const setPapel = (x: Papel) => { setPapelEstado(x); try { localStorage.setItem('tverso.multi.papel', x); } catch { /* ignora */ } };
  const [secaoProd, setSecaoProd] = useState<SecaoProdutora>('inicio');
  const mobile = useMobile();
  const [opcoes, setOpcoes] = useState(false);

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

  let corpo;
  if (carregando) corpo = <div className="vazio">Conectando ao servidor…</div>;
  else if (!sessao) corpo = <div className="vazio">Faça login para jogar online.</div>;
  else if (!minha) {
    corpo = (
      <Fundar onFundar={async (cfg) => {
        const { error } = await supabase.rpc('fundar_emissora', { p_nome: cfg.nome, p_cor: cfg.cor, p_logo: cfg.logo || null, p_tipo: cfg.tipo, p_regiao: cfg.regiao });
        if (error) return traduzirErro(/emissoras_nome_unico/.test(error.message) ? 'Já existe uma emissora com esse nome.' : error.message);
        if (cfg.tipo === 'cabo' && cfg.publico && cfg.publico !== 'livre') await supabase.rpc('definir_publico', { p_publico: cfg.publico });
        await carregar();
        return null;
      }} />
    );
  } else {
    corpo = <EmissoraMulti uid={sessao.user.id} usuario={usuario} minha={minha as EmissoraServidor} regiao={regiao as EmissoraServidor[]} donos={donos} total={total} recarregar={carregar} />;
  }

  const SECOES_PROD: { id: SecaoProdutora; nome: string }[] = [
    { id: 'inicio', nome: '🏠 Início' }, { id: 'nova', nome: '➕ Nova' }, { id: 'producoes', nome: '🎞️ Produções' },
    { id: 'negociacoes', nome: '🤝 Propostas' }, { id: 'pitches', nome: '📣 Mural' }, { id: 'elenco', nome: '🎭 Talentos' }, { id: 'financas', nome: '💰 Finanças' },
  ];
  if (papel === 'produtora') {
    corpo = (
      <FonteProvider modo="multi">
        {mobile ? <NavMovel atual={secaoProd} onIr={(id) => setSecaoProd(id as SecaoProdutora)} itens={SECOES_PROD.map((x) => ({ id: x.id, ...separar(x.nome) }))} /> : (
          <div className="abas">
            {SECOES_PROD.map((x) => <button key={x.id} className={`aba ${secaoProd === x.id ? 'ativo' : ''}`} onClick={() => setSecaoProd(x.id)}>{x.nome}</button>)}
          </div>
        )}
        <AreaProdutora key={secaoProd} secao={secaoProd} onIr={setSecaoProd} />
      </FonteProvider>
    );
  }

  if (papel === 'rede') corpo = sessao ? <RedeMulti uid={sessao.user.id} /> : <div className="vazio">Faça login para jogar online.</div>;

  return (
    <div className="multi">
      {mobile ? (
        <header className="topo-movel">
          <div className="topo-movel__linha">
            <Logo />
            <div className="topo-movel__titulo">
              <small>🌍 Multi · @{usuario}</small>
              <b>{papel === 'produtora' ? 'Sua produtora' : papel === 'rede' ? 'Cabo e streaming' : minha ? minha.nome : 'Fundar emissora'}</b>
            </div>
            <BotaoSom />
            <button className="topo-movel__mais" aria-label="Opções" onClick={() => setOpcoes(!opcoes)}>⋯</button>
          </div>
          <div className="papel-movel">
            <button className={papel === 'emissora' ? 'ativo' : ''} onClick={() => setPapel('emissora')}>🏢 Emissora</button>
            <button className={papel === 'produtora' ? 'ativo' : ''} onClick={() => setPapel('produtora')}>🎬 Produtora</button>
            <button className={papel === 'rede' ? 'ativo' : ''} onClick={() => setPapel('rede')}>🛰️ Cabo</button>
          </div>
          {opcoes && (
            <div className="topo-movel__menu" onClick={() => setOpcoes(false)}>
              <button onClick={onTrocarModo}>🕹️ Ir para o single player</button>
              <button onClick={() => navigate('/modo')}>🎮 Modos de jogo</button>
              <button onClick={sairConta}>⏻ Sair da conta</button>
            </div>
          )}
        </header>
      ) : (
      <header className="topo">
          <Logo />
          <div className="topo__titulo">
            <small>Multiplayer · @{usuario}</small>
            <h1>{papel === 'produtora' ? 'Sua produtora' : papel === 'rede' ? 'Cabo e streaming' : minha ? 'Sua emissora' : 'Fundar emissora'}</h1>
          </div>
          <div className="papel-multi">
            <button className={papel === 'emissora' ? 'ativo' : ''} onClick={() => setPapel('emissora')}>🏢 Emissora</button>
            <button className={papel === 'produtora' ? 'ativo' : ''} onClick={() => setPapel('produtora')}>🎬 Produtora</button>
            <button className={papel === 'rede' ? 'ativo' : ''} onClick={() => setPapel('rede')}>🛰️ Cabo/Streaming</button>
          </div>
          <BotaoSom />
          <button className="troca-modo" onClick={onTrocarModo} title="Trocar para o single player">🌍 Multi <span>⇄</span> 🕹️ Single</button>
          <button className="botao botao--fantasma" onClick={() => navigate('/modo')}>Modos</button>
          <button className="botao botao--fantasma" onClick={sairConta}>Sair</button>
        </header>
      )}
      <main className="principal multi__principal">{msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}<ProtecaoErro key={papel} nome={papel}>{corpo}</ProtecaoErro></main>
    </div>
  );
}
