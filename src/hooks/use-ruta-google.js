import { useEffect, useRef, useState } from 'react';
import { calcularRutaGoogle } from '@/lib/maps/rutaGoogle';
import { debeRecalcularRuta } from '@/lib/maps/recalculoDeRuta';

/**
 * Ruta por calles del domiciliario a su destino, recalculada con prudencia (cada cálculo se cobra).
 * @param {number[]|null} origen [lat, lng] actual del domiciliario
 * @param {number[]|null} destino [lat, lng] del siguiente punto (negocio o cliente)
 * @param {boolean} activo si es false no se calcula nada (mapa cerrado o sin Google)
 * @returns {{puntos:number[][], metros:number|null, segundos:number|null}|null}
 */
export const useRutaGoogle = (origen, destino, activo = true) => {
  const [ruta, setRuta] = useState(null);
  const ultimo = useRef(null);
  const enCurso = useRef(false);
  const claveO = origen ? `${origen[0]},${origen[1]}` : '';
  const claveD = destino ? `${destino[0]},${destino[1]}` : '';

  useEffect(() => {
    if (!activo || !origen || !destino || enCurso.current) return undefined;
    if (!debeRecalcularRuta({ ultimo: ultimo.current, origen, destino, ahora: Date.now() })) return undefined;
    let vigente = true;
    enCurso.current = true;
    ultimo.current = { origen, destino, t: Date.now() };
    calcularRutaGoogle(origen, destino)
      .then((r) => { if (vigente) setRuta(r); })
      .finally(() => { enCurso.current = false; });
    return () => { vigente = false; };
  }, [claveO, claveD, activo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si cambia el destino, la ruta vieja ya no sirve.
  useEffect(() => { setRuta(null); }, [claveD]);
  return ruta;
};
