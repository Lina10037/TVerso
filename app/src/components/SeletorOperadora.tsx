import { useEffect, useState } from 'react';
import { useJogo } from '../jogo/JogoContext';
import { jogadorDe } from '../jogo/motor';
import { garantirRedes, trocarOperadora, type Rede } from '../jogo/redes';
import LogoEmissora from './LogoEmissora';

const estrelas = (n: number) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

/** Emissora a cabo: em qual operadora o canal é transmitido (o sinal depende da rede dela). */
/** `aoEscolher` (multiplayer): avisa o servidor; operadora de jogador = id, operadora da região = null. */
export default function SeletorOperadora({ aoEscolher }: { aoEscolher?: (redeId: string | null) => void } = {}) {
  const { estado, agir } = useJogo();
  const [aberto, setAberto] = useState(false);
  const semRedes = !!estado && !estado.redes?.length;
  useEffect(() => { if (semRedes) agir((e) => { garantirRedes(e); }); }, [semRedes, agir]);
  if (!estado) return null;
  const eu = jogadorDe(estado);
  if (eu.tipo === 'aberta' || !eu.contratoCabo) return null;
  const redes: Rede[] = (estado.redes || []).filter((r) => r.tipo === 'cabo');
  if (!redes.length) return null;
  const atual = redes.find((r) => r.id === eu.operadora);
  const agora = estado.dia * 1440 + estado.minuto;
  const linha = (r: Rede, escolher?: boolean) => {
    const ev = r.evento && r.evento.ate > agora ? r.evento : null;
    return (
      <div key={r.id} className={`operadora ${ev ? 'operadora--falha' : ''}`}>
        <LogoEmissora canal={{ nome: r.nome, cor: r.cor, logo: r.logo }} tamanho={32} />
        <div>
          <strong>{r.nome}{r.jogador ? ' (sua)' : ''}{r.remoto ? ' 👤 jogador' : ''}</strong>
          <small><span className="estrelas-ouro">{estrelas(r.avaliacao)}</span> {r.avaliacao.toFixed(1)} · rede {Math.round(r.qualidade)}% · {r.clientes.toFixed(2)} mi de clientes</small>
          {ev ? <small className="neg">{ev.emoji} {ev.titulo}: seu canal está fora do ar nessa rede (volta em ~{Math.max(1, ev.ate - agora)} min)</small>
            : r.reclamacoes[0] && <small>💬 "{r.reclamacoes[0].texto}"</small>}
        </div>
        {escolher && <button className="botao botao--fantasma" onClick={() => { if (confirm(r.remoto ? `Enviar proposta para entrar no pacote da ${r.nome}? O dono da operadora decide.` : `Trocar a transmissão do seu canal para a ${r.nome}?`)) { if (aoEscolher) aoEscolher(r.remoto ? r.id : null); if (!r.remoto) agir((e) => trocarOperadora(e, jogadorDe(e), r.id)); setAberto(false); } }}>{r.remoto ? 'Enviar proposta' : 'Transmitir aqui'}</button>}
      </div>
    );
  };
  return (
    <section className="bloco seletor-operadora">
      <h3 className="secao-titulo">🛰️ Operadora de cabo</h3>
      <p className="dica">O sinal do seu canal para os assinantes depende da rede da operadora: falhas na rede dela derrubam o seu canal. Dá para trocar de operadora quando quiser.</p>
      {atual ? linha(atual) : <small>Escolha uma operadora.</small>}
      <button className="link-botao" onClick={() => setAberto(!aberto)}>{aberto ? 'fechar' : 'ver outras operadoras'}</button>
      {aberto && redes.filter((r) => r.id !== eu.operadora).map((r) => linha(r, true))}
    </section>
  );
}
