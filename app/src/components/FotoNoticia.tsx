import { FOTO_EDITORIA } from '../jogo/roteiro';

/** "Foto" da matéria: a enviada pela sua redação ou uma ilustração montada pela editoria. */
export default function FotoNoticia({ emoji, editoria, foto, legenda, pequena }: { emoji: string; editoria?: string; foto?: string; legenda?: string; pequena?: boolean }) {
  const f = FOTO_EDITORIA[editoria || ''] || { cor: '#3a4258', extras: '📰🎥🎙️' };
  return (
    <div className={`foto-noticia ${pequena ? 'foto-noticia--pequena' : ''}`} style={{ '--cor-foto': f.cor } as React.CSSProperties}>
      {foto ? <img src={foto} alt="" /> : (
        <>
          <span className="foto-noticia__fundo">{f.extras}</span>
          <span className="foto-noticia__principal">{emoji}</span>
        </>
      )}
      {!pequena && <small className="foto-noticia__credito">{foto ? 'Foto: sua redação' : 'Foto: Agência TVerso'}{legenda ? ` · ${legenda}` : ''}</small>}
    </div>
  );
}
