import { distanciaMetros } from '@/lib/maps/distancia';

/**
 * Decide si hay que volver a pedir la ruta a Google. Cada cálculo se cobra, así que solo se repite cuando
 * cambió el destino, o pasaron al menos 30 s y el domiciliario se movió 100 m o más desde el último cálculo.
 * @param {{ultimo:{origen:number[],destino:number[],t:number}|null, origen:number[], destino:number[], ahora:number, minMs?:number, minMetros?:number}} p
 */
export const debeRecalcularRuta = ({ ultimo, origen, destino, ahora, minMs = 30000, minMetros = 100 }) => {
  if (!origen || !destino) return false;
  if (!ultimo) return true;
  if (ultimo.destino[0] !== destino[0] || ultimo.destino[1] !== destino[1]) return true;
  if (ahora - ultimo.t < minMs) return false;
  const metros = distanciaMetros(ultimo.origen, origen);
  return metros !== null && metros >= minMetros;
};
