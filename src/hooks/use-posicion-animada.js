import { useEffect, useRef, useState } from 'react';
import { interpolar, suavizado } from '@/lib/maps/animacion';

/**
 * Devuelve una posición que se desliza hacia `destino` ([lat, lng]) en `duracionMs`, en vez de saltar.
 * Si llega un punto nuevo a mitad del movimiento, parte desde donde va. Sin requestAnimationFrame
 * (pruebas, navegadores raros) salta directo, que es el comportamiento anterior.
 */
export const usePosicionAnimada = (destino, duracionMs = 1200) => {
  const [posicion, setPosicion] = useState(destino);
  const actual = useRef(destino);
  const raf = useRef(null);
  const clave = destino ? `${destino[0]},${destino[1]}` : '';

  useEffect(() => {
    if (!destino) { actual.current = null; setPosicion(null); return undefined; }
    const raf_ = typeof window !== 'undefined' ? window.requestAnimationFrame : undefined;
    if (!actual.current || !raf_ || duracionMs <= 0) { actual.current = destino; setPosicion(destino); return undefined; }
    const desde = actual.current;
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / duracionMs);
      const p = interpolar(desde, destino, suavizado(t));
      actual.current = p;
      setPosicion(p);
      if (t < 1) raf.current = window.requestAnimationFrame(paso);
    };
    raf.current = window.requestAnimationFrame(paso);
    return () => { if (raf.current) window.cancelAnimationFrame(raf.current); };
  }, [clave, duracionMs]); // eslint-disable-line react-hooks/exhaustive-deps

  return posicion;
};
