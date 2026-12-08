import { useEffect, useState } from 'react';
import { useJogo } from '../jogo/JogoContext';
import { GENEROS, dinheiro } from '../jogo/dados';
import { bloqueioDireito, DIREITOS, DURACOES, condicoes, exibicoesDe, negociar, pedido, resultadoContrato, type ContratoLicenca, type Direito, type Parte, type Proposta } from '../jogo/contratos';
import { dataTexto } from '../jogo/tempo';
import LogoEmissora from './LogoEmissora';
import { destravar, efeito } from '../jogo/som';

const ORIGEM: Record<string, string> = {
  mercado: 'Contrato de licença de exibição', preestreia: 'Contrato de pré-estreia com exclusividade', piloto: 'Contrato de compra de produção',
  saida: 'Contrato de licenciamento a terceiros', renovacao: 'Aditivo de renovação de licença', producao: 'Contrato de produção terceirizada (custo por exibição)',
};
const TIPO_PARTE: Record<Parte['tipo'], string> = { emissora: 'Emissora', produtora: 'Produtora', distribuidora: 'Distribuidora' };

function Assinatura({ parte, papel }: { parte: Parte; papel: string }) {
  return (
    <div className="folha__assinatura">
      <LogoEmissora canal={{ nome: parte.nome, cor: parte.cor, logo: parte.logo }} tamanho={38} />
      <span className="folha__rubrica">{parte.nome}</span>
      <small>{papel} · {TIPO_PARTE[parte.tipo]}{parte.jogador ? ' (você)' : ''}</small>
    </div>
  );
}

function Carimbo({ animar, partes }: { animar: boolean; partes: [Parte, Parte] }) {
  return (
    <div className={`carimbo ${animar ? 'carimbo--animar' : ''}`} aria-hidden>
      <span className="carimbo__titulo">APROVADO</span>
      <span className="carimbo__marcas">
        <LogoEmissora canal={{ nome: partes[0].nome, cor: partes[0].cor, logo: partes[0].logo }} tamanho={22} />
        <b>✔</b>
        <LogoEmissora canal={{ nome: partes[1].nome, cor: partes[1].cor, logo: partes[1].logo }} tamanho={22} />
      </span>
      <small>ASSINADO PELAS DUAS PARTES</small>
    </div>
  );
}

/** Folha do contrato: negociação (termos, direitos, valor), assinatura com carimbo e consulta depois. */
export default function FolhaContrato({ proposta, contrato, animar, onFechar }: { proposta?: Proposta; contrato?: ContratoLicenca; animar?: boolean; onFechar: () => void }) {
  const { estado, agir } = useJogo();
  const [prop, setProp] = useState<Proposta | undefined>(() => (proposta ? structuredClone(proposta) : undefined));
  const [pct, setPct] = useState(100);
  const [msg, setMsg] = useState<string | null>(null);
  const [contra, setContra] = useState<number | null>(null);
  const [assinado, setAssinado] = useState<ContratoLicenca | null>(contrato || null);
  const [fase, setFase] = useState<'nada' | 'caneta' | 'carimbo' | 'pronto'>(contrato ? (animar ? 'caneta' : 'pronto') : 'nada');

  useEffect(() => {
    if (fase === 'caneta') { const t = setTimeout(() => { setFase('carimbo'); efeito('carimbo'); }, 1000); return () => clearTimeout(t); }
    if (fase === 'carimbo') { const t = setTimeout(() => { setFase('pronto'); efeito('aplausos'); }, 2000); return () => clearTimeout(t); }
  }, [fase]);

  if (!estado) return null;

  // ---------- contrato já assinado (consulta) ----------
  const k = assinado ? estado.contratosLic?.find((x) => x.id === assinado.id) || assinado : null;
  if (k && k.licenciante) {
    const lucro = resultadoContrato(k);
    return (
      <div className="modal" onClick={onFechar}>
        <div className="folha" onClick={(e) => e.stopPropagation()}>
          <button className="fechar" onClick={onFechar}>✕</button>
          <header className="folha__cab">
            <small>TVerso · {ORIGEM[k.origem]}</small>
            <h2>{k.emoji} {k.titulo}</h2>
            <span>Nº {k.id.toUpperCase()} · assinado em {dataTexto(k.assinado, false)}{k.renovacoes ? ` · ${k.renovacoes} renovação(ões)` : ''}</span>
          </header>
          <p className="folha__clausula"><b>Partes.</b> <b>{k.licenciante.nome}</b> ({TIPO_PARTE[k.licenciante.tipo]}), dona dos direitos, cede a <b>{k.licenciado.nome}</b> ({TIPO_PARTE[k.licenciado.tipo]}) os direitos abaixo.</p>
          <ul className="folha__dados">
            <li><span>Modelo</span><b>{k.modelo === 'royalty' ? 'Royalty por exibição' : 'Licença paga na assinatura'}</b></li>
            <li><span>Taxa de licenciamento</span><b>{dinheiro(k.entrada)}</b></li>
            {k.modelo === 'royalty' && <li><span>Royalty por exibição</span><b>{dinheiro(k.royalty)}</b></li>}
            <li><span>Valor do contrato</span><b>{dinheiro(k.valor)}</b></li>
            <li><span>Exibições</span><b>{k.feitas} de {k.exibicoes}</b></li>
            <li><span>Vigência</span><b>{dataTexto(k.inicio, false)} a {dataTexto(k.fim, false)} ({k.dias} dias)</b></li>
            <li><span>Situação</span><b className={k.status === 'ativo' ? 'pos' : 'neg'}>{k.status === 'ativo' ? `Ativo · vence em ${Math.max(0, k.fim - estado.dia)} dias` : k.status === 'vencido' ? 'Vencido (pode renovar por 7 dias)' : 'Encerrado'}</b></li>
            <li><span>Royalties pagos</span><b>{dinheiro(k.royaltiesPagos)}</b></li>
            {(k.direitos.includes('produtos') || k.direitos.includes('streaming')) && <li><span>Produtos e streaming</span><b>{dinheiro(k.extras)} (repasse {dinheiro(k.repasse)})</b></li>}
            <li><span>{lucro >= 0 ? 'Lucro para você' : 'Custo para você'}</span><b className={lucro >= 0 ? 'pos' : 'neg'}>{dinheiro(lucro)}</b></li>
          </ul>
          <div className="folha__direitos">
            <b>Direitos permitidos</b>
            {(Object.keys(DIREITOS) as Direito[]).map((d) => <span key={d} className={k.direitos.includes(d) ? 'sim' : 'nao'}>{k.direitos.includes(d) ? '✅' : '—'} {DIREITOS[d].emoji} {DIREITOS[d].nome}</span>)}
          </div>
          <div className="folha__assinaturas">
            <Assinatura parte={k.licenciante} papel="Licenciante" />
            <Assinatura parte={k.licenciado} papel="Licenciado" />
          </div>
          {(fase === 'carimbo' || fase === 'pronto') && <Carimbo animar={fase === 'carimbo'} partes={[k.licenciante, k.licenciado]} />}
          {fase === 'pronto' && <button className="botao botao--principal" onClick={onFechar}>Fechar a folha</button>}
        </div>
      </div>
    );
  }

  // ---------- negociação ----------
  if (!prop) return null;
  const vendendo = !!prop.licenciante.jogador && !prop.licenciado.jogador;
  const ped = pedido(prop);
  const valor = Math.round((ped * pct) / 100 / 1000) * 1000;
  const cond = condicoes(contra ?? valor, prop.termos);
  const g = GENEROS[prop.genero];
  const mudarTermos = (t: Partial<Proposta['termos']>) => {
    const termos = { ...prop.termos, ...t };
    termos.exibicoes = exibicoesDe(prop, termos);
    setProp({ ...prop, termos });
    setContra(null);
    setMsg(null);
  };
  const recebe = !estado ? undefined : prop.licenciado.jogador ? estado.canais.find((c) => c.jogador) : prop.canal ? estado.canais.find((c) => c.id === prop.canal) : undefined;
  const bloqueio = (d: Direito) => bloqueioDireito(recebe, estado?.pesquisa?.feitas || [], d);
  const alternar = (d: Direito) => {
    const tem = prop.termos.direitos.includes(d);
    if (!tem && bloqueio(d)) return setMsg(bloqueio(d));
    const direitos = tem ? prop.termos.direitos.filter((x) => x !== d) : [...prop.termos.direitos, d];
    if (!direitos.includes('aberta') && !direitos.includes('cabo')) return setMsg('O contrato precisa de pelo menos uma janela de exibição (aberta ou cabo).');
    mudarTermos({ direitos });
  };
  const assinar = (v: number) => {
    destravar();
    let r: ReturnType<typeof negociar> | null = null;
    const copia = structuredClone(prop);
    const erro = agir((e) => { r = negociar(e, copia, v); return r.aceito ? null : 'recusado'; });
    const res = r as ReturnType<typeof negociar> | null;
    setProp({ ...copia });
    if (!res) return setMsg(erro);
    if (!res.aceito) { setMsg(res.msg); setContra(res.contra ?? null); return; }
    setAssinado({ id: res.contratoId } as ContratoLicenca);
    setFase('caneta');
  };

  return (
    <div className="modal" onClick={onFechar}>
      <div className="folha" onClick={(e) => e.stopPropagation()}>
        <button className="fechar" onClick={onFechar}>✕</button>
        <header className="folha__cab">
          <small>TVerso · {ORIGEM[prop.origem]} · minuta para negociação</small>
          <h2>{prop.emoji} {prop.titulo}</h2>
          <span>{g.nome} · nota {prop.qualidade}{prop.episodios > 1 ? ` · ${prop.episodios} episódios` : ''}</span>
        </header>
        <p className="folha__clausula"><b>Partes.</b> <b>{prop.licenciante.nome}</b> ({TIPO_PARTE[prop.licenciante.tipo]}{prop.licenciante.jogador ? ', você' : ''}) cede a <b>{prop.licenciado.nome}</b> ({TIPO_PARTE[prop.licenciado.tipo]}{prop.licenciado.jogador ? ', você' : ''}) os direitos marcados abaixo.</p>

        <div className="folha__campo">
          <b>Modelo de pagamento</b>
          <div className="botoes-linha">
            <button className={`chip-filtro ${prop.termos.modelo === 'licenca' ? 'ativo' : ''}`} onClick={() => mudarTermos({ modelo: 'licenca' })}>💵 Licença (paga tudo na assinatura)</button>
            <button className={`chip-filtro ${prop.termos.modelo === 'royalty' ? 'ativo' : ''}`} onClick={() => mudarTermos({ modelo: 'royalty' })}>🤝 Royalty (20% + por exibição)</button>
          </div>
        </div>
        <div className="folha__campo">
          <b>Validade</b>
          <div className="botoes-linha">
            {Object.keys(DURACOES).map(Number).map((d) => <button key={d} className={`chip-filtro ${prop.termos.dias === d ? 'ativo' : ''}`} onClick={() => mudarTermos({ dias: d })}>{d} dias</button>)}
          </div>
          <small>Vence em {dataTexto(estado.dia + prop.termos.dias, false)}. Depois pode ser renovado ou não.</small>
        </div>
        <div className="folha__campo">
          <b>Direitos permitidos (cada direito muda o preço)</b>
          <div className="folha__direitos folha__direitos--editar">
            {(Object.keys(DIREITOS) as Direito[]).map((d) => (
              <label key={d} className={`${prop.termos.direitos.includes(d) ? 'sim' : 'nao'} ${bloqueio(d) && !prop.termos.direitos.includes(d) ? 'bloqueado' : ''}`}>
                <input type="checkbox" checked={prop.termos.direitos.includes(d)} disabled={!!bloqueio(d) && !prop.termos.direitos.includes(d)} onChange={() => alternar(d)} />
                <span>{bloqueio(d) && !prop.termos.direitos.includes(d) ? '🔒' : DIREITOS[d].emoji} {DIREITOS[d].nome}{DIREITOS[d].fator !== 1 && <em> +{Math.round((DIREITOS[d].fator - 1) * 100)}%</em>}</span>
                <small>{bloqueio(d) && !prop.termos.direitos.includes(d) ? bloqueio(d) : DIREITOS[d].desc}</small>
              </label>
            ))}
          </div>
        </div>

        <ul className="folha__dados">
          <li><span>Pedido de {vendendo ? prop.licenciado.nome : prop.licenciante.nome}</span><b>{dinheiro(vendendo ? Math.round(ped / 1000) * 1000 : ped)}</b></li>
          <li><span>Exibições</span><b>{prop.termos.exibicoes}</b></li>
          <li><span>Sua proposta</span><b>{dinheiro(contra ?? valor)}</b></li>
          <li><span>Taxa na assinatura</span><b>{dinheiro(cond.entrada)}</b></li>
          {cond.royalty > 0 && <li><span>Royalty por exibição</span><b>{dinheiro(cond.royalty)}</b></li>}
          <li><span>{vendendo ? 'Você recebe (total previsto)' : 'Você paga (total previsto)'}</span><b>{dinheiro(cond.entrada + cond.royalty * prop.termos.exibicoes)}</b></li>
        </ul>

        {!contra && (
          <div className="folha__campo">
            <b>{vendendo ? 'Quanto você pede' : 'Quanto você oferece'}: {pct}% do pedido</b>
            <input type="range" min={vendendo ? 80 : 50} max={vendendo ? 160 : 110} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} />
          </div>
        )}
        {msg && <div className="alerta">{msg}</div>}

        <div className="folha__assinaturas">
          <Assinatura parte={prop.licenciante} papel="Licenciante" />
          <Assinatura parte={prop.licenciado} papel="Licenciado" />
        </div>

        {fase === 'caneta' ? <div className="folha__assinando">✍️ Assinando…</div> : (
          <div className="botoes-linha">
            {contra
              ? <>
                <button className="botao botao--principal" onClick={() => assinar(contra)}>✍️ Aceitar {dinheiro(contra)} e assinar</button>
                <button className="botao botao--fantasma" onClick={() => { setContra(null); setMsg(null); }}>Fazer outra proposta</button>
              </>
              : <button className="botao botao--principal" onClick={() => assinar(valor)}>✍️ Propor e assinar · {dinheiro(valor)}</button>}
            <button className="botao botao--fantasma" onClick={onFechar}>Desistir</button>
          </div>
        )}
      </div>
    </div>
  );
}
