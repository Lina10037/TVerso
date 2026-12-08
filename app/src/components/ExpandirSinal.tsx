import { useState } from 'react';
import { useJogo } from '../jogo/JogoContext';
import { TRANSMISSORES, dinheiro, precoConcessao, REGIOES } from '../jogo/dados';
import {
  abrirSinalAberto, chanceOperadora, comprarConcessao, comprarTransmissor, jogadorDe, NOME_TIPO, precoAbrirSinal, precoCarregamento, proporEntradaCabo, temMultisinal,
} from '../jogo/motor';
import type { Rede } from '../jogo/redes';
import type { Estado } from '../jogo/tipos';
import EscolherNumero from './EscolherNumero';
import LogoEmissora from './LogoEmissora';

/** No multiplayer as mudanças passam pelo servidor. Cada função devolve o erro (ou null). */
export interface AcoesMulti {
  abrirSinal: () => Promise<string | null>;
  ativarCabo: () => Promise<string | null>;
  contratarNPC: (redeId: string) => Promise<string | null>;
  proporJogador: (redeId: string) => Promise<string | null>;
  concessao: (n: number) => Promise<string | null>;
  transmissor: (id: string) => Promise<string | null>;
  ocupados: Record<number, string>;
}

/**
 * Expansão do canal: com a pesquisa Multissinal, TV aberta entra no pacote de uma operadora
 * e TV a cabo abre sinal aberto — o mesmo canal, a mesma programação. App e redes sociais aparecem aqui também.
 */
export default function ExpandirSinal({ multi }: { multi?: AcoesMulti }) {
  const { estado, agir } = useJogo();
  const [msg, setMsg] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  if (!estado) return null;
  const eu = jogadorDe(estado);
  const feitas = estado.pesquisa?.feitas || [];
  const multisinal = temMultisinal(estado);
  const f = (REGIOES.find((r) => r.id === estado.regiao)?.pop || 13) / 13;
  const fazer = async (local: (e: Estado) => string | null, remoto?: () => Promise<string | null>, ok?: string) => {
    const erro = remoto ? await remoto() : agir((e) => local(e));
    setMsg(erro || ok || null);
  };
  const operadoras: Rede[] = (estado.redes || []).filter((r) => r.tipo === 'cabo');
  const precisaCabo = (eu.tipo === 'aberta' || eu.tipo === 'dupla') && !eu.contratoCabo;
  const precisaAberta = eu.tipo === 'dupla' && (!eu.concessao || !eu.transmissor);

  const itens = [
    { emoji: '🔀', nome: 'Multissinal', ok: multisinal, desc: multisinal ? `Canal ${NOME_TIPO[eu.tipo]}` : 'Pesquise no Laboratório (Sinal) para estar na aberta e no cabo.' },
    { emoji: '📱', nome: 'App / streaming', ok: feitas.includes('sin_app'), desc: feitas.includes('sin_app') ? 'Direito de streaming liberado nos contratos e programas à venda para streamings.' : 'Pesquise "App de TV ao vivo".' },
    { emoji: '🎬', nome: 'Redes sociais', ok: feitas.includes('nic_social'), desc: feitas.includes('nic_social') ? 'Cortes dos programas rendendo nas redes.' : 'Pesquise "Canal nas redes sociais".' },
  ];

  return (
    <section className="bloco expandir">
      <button className="expandir__cab" onClick={() => setAberto(!aberto)}>
        <h3 className="secao-titulo">🚀 Expandir o canal</h3>
        <span className="expandir__selos">{itens.map((x) => <i key={x.nome} className={x.ok ? 'ok' : ''} title={x.nome}>{x.emoji}</i>)}</span>
        <b>{aberto ? '▴' : '▾'}</b>
      </button>
      {aberto && (
        <>
          <div className="expandir__itens">
            {itens.map((x) => <div key={x.nome} className={`expandir__item ${x.ok ? 'ok' : ''}`}><b>{x.emoji} {x.nome}</b><small>{x.ok ? '✅ ' : '🔒 '}{x.desc}</small></div>)}
          </div>
          {msg && <div className="alerta" onClick={() => setMsg(null)}>{msg}</div>}

          {multisinal && eu.tipo === 'cabo' && (
            <div className="expandir__acao">
              <p className="dica">Abra sinal aberto mantendo o mesmo canal e a mesma programação. Depois escolha o número do canal e o transmissor.</p>
              <button className="botao botao--principal" onClick={() => fazer((e) => abrirSinalAberto(e), multi?.abrirSinal, 'Sinal aberto liberado! Agora a concessão e o transmissor.')}>📡 Abrir sinal aberto · {dinheiro(precoAbrirSinal(estado))}</button>
            </div>
          )}

          {multisinal && precisaAberta && (
            <div className="expandir__acao">
              {!eu.concessao ? (
                <EscolherNumero
                  ocupados={multi?.ocupados || Object.fromEntries(estado.canais.filter((c) => c.concessao && !c.jogador).map((c) => [c.numero, c.nome]))}
                  preco={(n) => Math.round(precoConcessao(n) * f / 1000) * 1000}
                  onComprar={(n) => fazer((e) => comprarConcessao(e, n), multi && (() => multi.concessao(n)), `Concessão do canal ${n} aprovada!`)}
                />
              ) : (
                <div className="opcoes-linha">
                  {TRANSMISSORES.map((t) => (
                    <button key={t.id} className="tipo" onClick={() => fazer((e) => comprarTransmissor(e, t.id), multi && (() => multi.transmissor(t.id)), `${t.nome} instalado!`)}>
                      <strong>{t.nome}</strong><small>Cobertura inicial {Math.round(t.cobertura * 100)}% · {dinheiro(Math.round(t.preco * f / 1000) * 1000)}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {multisinal && eu.tipo === 'aberta' && multi && (
            <div className="expandir__acao">
              <p className="dica">Ative o multissinal no servidor para o seu canal poder entrar no pacote de uma operadora de cabo.</p>
              <button className="botao botao--principal" onClick={() => fazer(() => null, multi.ativarCabo, 'Multissinal ativo! Agora proponha a entrada numa operadora.')}>🔀 Ativar aberta + cabo</button>
            </div>
          )}

          {multisinal && precisaCabo && !(multi && eu.tipo === 'aberta') && (
            <div className="expandir__acao">
              <p className="dica">Envie uma proposta para entrar no pacote de uma operadora. Elas olham prestígio, audiência e tecnologia de sinal; o carregamento custa {dinheiro(precoCarregamento(estado))}.</p>
              {operadoras.map((r) => (
                <div key={r.id} className="operadora">
                  <LogoEmissora canal={{ nome: r.nome, cor: r.cor, logo: r.logo }} tamanho={30} />
                  <div>
                    <strong>{r.nome}{r.jogador ? ' (sua)' : ''}{r.remoto ? ' 👤 jogador' : ''}</strong>
                    <small>{r.clientes.toFixed(2)} mi de clientes · ⭐ {r.avaliacao.toFixed(1)}{!r.remoto ? ` · chance ${Math.round(chanceOperadora(estado, r.id) * 100)}%` : ' · o dono decide'}</small>
                  </div>
                  <button className="botao botao--fantasma" onClick={() => fazer(
                    (e) => proporEntradaCabo(e, r.id),
                    multi && (r.remoto ? () => multi.proporJogador(r.id) : async () => {
                      const teste = structuredClone(estado);
                      const erro = proporEntradaCabo(teste, r.id);
                      if (erro) { agir((e) => { e.recusasCabo = teste.recusasCabo; }); return erro; }
                      return multi.contratarNPC(r.id);
                    }),
                    r.remoto ? 'Proposta enviada! O dono da operadora vai responder.' : `Aceito! Seu canal entrou no pacote da ${r.nome}.`,
                  )}>{r.remoto ? '✉️ Enviar proposta' : '🤝 Propor'}</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
