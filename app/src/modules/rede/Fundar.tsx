import { useState } from 'react';
import { useJogo } from '../../jogo/JogoContext';

const CORES = ['#ff4d58', '#f5c451', '#ff8a3d', '#e84393', '#3ddc97', '#00b8d9'];

export default function Fundar() {
  const { iniciar } = useJogo();
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(CORES[0]);
  const [tipo, setTipo] = useState<'aberta' | 'cabo'>('aberta');

  return (
    <div className="fundar">
      <div className="fundar__cab">
        <span className="ao-vivo">● NOVA EMISSORA</span>
        <h2>Funde sua emissora</h2>
        <p>Você vai disputar audiência com a Rede Aurora, o Canal Horizonte e a TV Cometa.</p>
      </div>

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

      <div className="campo">
        <span>Tipo de emissora</span>
        <div className="tipos">
          <button className={`tipo ${tipo === 'aberta' ? 'ativo' : ''}`} onClick={() => setTipo('aberta')}>
            <strong>📡 TV Aberta</strong>
            <small>Receita de comerciais, público enorme. Compre antenas para ampliar o sinal. Respeite a classificação indicativa ou leve multa.</small>
          </button>
          <button className={`tipo ${tipo === 'cabo' ? 'ativo' : ''}`} onClick={() => setTipo('cabo')}>
            <strong>🛰️ TV a Cabo</strong>
            <small>Receita de assinaturas toda semana + comerciais menores. Público menor e sem regras de horário.</small>
          </button>
        </div>
      </div>

      <button className="botao botao--principal" disabled={!nome.trim()} onClick={() => iniciar({ nome: nome.trim(), cor, tipo })}>
        Colocar no ar 📺
      </button>
    </div>
  );
}
