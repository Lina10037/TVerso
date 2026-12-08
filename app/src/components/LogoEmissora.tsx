import type { Canal } from '../jogo/tipos';

/** Logo da emissora: imagem enviada pelo jogador ou sigla com a cor da marca. */
export default function LogoEmissora({ canal, tamanho = 28 }: { canal: Pick<Canal, 'nome' | 'cor' | 'logo'>; tamanho?: number }) {
  const sigla = canal.nome.split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 3).toUpperCase();
  if (canal.logo) {
    return <img className="logo-emissora" src={canal.logo} alt={canal.nome} style={{ width: tamanho, height: tamanho }} />;
  }
  return (
    <span className="logo-emissora logo-emissora--sigla" style={{ width: tamanho, height: tamanho, background: canal.cor, fontSize: tamanho * 0.38 }}>
      {sigla}
    </span>
  );
}

/** Lê uma imagem do aparelho e reduz para 160×160 (para caber no salvamento). */
export function lerLogo(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!arquivo.type.startsWith('image/')) return reject(new Error('Escolha um arquivo de imagem.'));
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    leitor.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida.'));
      img.onload = () => {
        const lado = 160;
        const canvas = document.createElement('canvas');
        canvas.width = lado;
        canvas.height = lado;
        const ctx = canvas.getContext('2d')!;
        const escala = Math.min(lado / img.width, lado / img.height);
        const w = img.width * escala;
        const h = img.height * escala;
        ctx.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(leitor.result);
    };
    leitor.readAsDataURL(arquivo);
  });
}
