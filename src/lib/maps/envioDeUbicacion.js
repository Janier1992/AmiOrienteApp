import { distanciaMetros } from '@/lib/maps/distancia';

/**
 * Decide si conviene enviar la posición del domiciliario al servidor. Se envía seguido mientras se mueve
 * (para que el cliente vea avanzar el pin) y poco cuando está quieto (ahorra batería, datos y escrituras).
 * @param {{ultimo:{pos:number[],t:number}|null, pos:number[], ahora:number, minMs?:number, minMetros?:number, maxMs?:number}} p
 */
export const debeEnviarUbicacion = ({ ultimo, pos, ahora, minMs = 8000, minMetros = 15, maxMs = 60000 }) => {
  if (!ultimo) return true;
  const dt = ahora - ultimo.t;
  if (dt < minMs) return false;
  const metros = distanciaMetros(ultimo.pos, pos);
  if (metros !== null && metros >= minMetros) return true;
  return dt >= maxMs;
};
