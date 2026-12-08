import { useEffect, useState } from 'react';

const CONSULTA = '(max-width: 760px)';
const agora = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(CONSULTA).matches;

/** true no celular (tela estreita): o jogo usa a interface mobile. */
export function useMobile() {
  const [mobile, setMobile] = useState(agora);
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(CONSULTA);
    const mudar = () => setMobile(m.matches);
    mudar();
    m.addEventListener?.('change', mudar);
    return () => m.removeEventListener?.('change', mudar);
  }, []);
  return mobile;
}
