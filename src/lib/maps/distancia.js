/**
 * Cálculos de distancia para el seguimiento del pedido. Todo en línea recta (no por calles): sirve para
 * decir «está cerca» y dar una hora aproximada, no para navegar.
 */
const RADIO_TIERRA_M = 6371000;
const aRadianes = (grados) => (grados * Math.PI) / 180;

/** Distancia en metros entre dos puntos [lat, lng] (fórmula de haversine). null si falta alguno. */
export const distanciaMetros = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b)) return null;
  const [lat1, lng1] = a; const [lat2, lng2] = b;
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return null;
  const dLat = aRadianes(lat2 - lat1);
  const dLng = aRadianes(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aRadianes(lat1)) * Math.cos(aRadianes(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** «350 m», «1,2 km». */
export const formatearDistancia = (metros) => {
  if (!Number.isFinite(metros)) return '';
  if (metros < 1000) return `${Math.max(10, Math.round(metros / 10) * 10)} m`;
  return `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
};

/** Minutos aproximados a una velocidad media (km/h) en moto por el pueblo; mínimo 1. */
export const minutosEstimados = (metros, velocidadKmh = 20) => {
  if (!Number.isFinite(metros) || velocidadKmh <= 0) return null;
  return Math.max(1, Math.ceil(metros / ((velocidadKmh * 1000) / 60)));
};

export const METROS_PARA_ESTAR_CERCA = 300;

/**
 * Estado del trayecto para mostrar al cliente.
 * @param {{estado?:string, posicion:number[]|null, recogida:number[]|null, entrega:number[]|null}} datos
 * @returns {{texto:string, metros:number|null, minutos:number|null, cerca:boolean, destino:'negocio'|'cliente'}|null}
 */
export const estadoDelTrayecto = ({ estado, posicion, recogida, entrega }) => {
  if (!posicion) return null;
  const yendoAlNegocio = estado === 'Asignado' && recogida;
  const destino = yendoAlNegocio ? recogida : entrega;
  const metros = destino ? distanciaMetros(posicion, destino) : null;
  const cerca = !yendoAlNegocio && metros !== null && metros < METROS_PARA_ESTAR_CERCA;
  const texto = yendoAlNegocio ? 'Tu domiciliario va al negocio por tu pedido' : cerca ? 'Tu domiciliario está cerca' : 'Tu pedido va en camino';
  return { texto, metros, minutos: metros === null ? null : minutosEstimados(metros), cerca, destino: yendoAlNegocio ? 'negocio' : 'cliente' };
};
