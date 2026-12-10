/**
 * Reglas del checkout que no dependen de la pantalla (para poder probarlas).
 * El servidor (create_order) repite y manda sobre todas: aquí solo se avisa antes y mejor.
 */
import { SERVICE_FEE, DELIVERY_BASE_FEE } from './constants';

export const DIRECCION_MIN = 8;
export const DIRECCION_MAX = 300;

/** Mensaje de error de la dirección escrita, o null si está bien. */
export function validarDireccion(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return 'Por favor ingresa una dirección de entrega.';
  if (t.length < DIRECCION_MIN) return `Escribe la dirección completa (al menos ${DIRECCION_MIN} caracteres): calle o carrera, número y barrio.`;
  if (t.length > DIRECCION_MAX) return `La dirección es muy larga (máximo ${DIRECCION_MAX} caracteres).`;
  return null;
}

/** Colombia aproximada: la misma caja que valida el servidor. */
export function dentroDeColombia(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -4.3 && lat <= 13.5 && lng >= -79.1 && lng <= -66.8;
}

/** Redondea a 6 decimales (~10 cm): suficiente y no guarda más precisión de la necesaria. */
export const redondearCoordenada = (n) => Math.round(Number(n) * 1e6) / 1e6;

/**
 * Clave que identifica ESTE intento de pedido para una tienda. Si la app reintenta (corte de red,
 * doble toque) con el mismo carrito, el servidor devuelve el pedido ya creado en vez de duplicarlo.
 * Si el carrito cambia, la clave cambia.
 */
export function claveDePedido(intentoId, storeId, items) {
  const firma = [...items]
    .map((i) => `${i.id ?? i.product_id}x${i.quantity}`)
    .sort()
    .join(',');
  return `${intentoId}:${storeId}:${firma}`.slice(0, 120);
}

/** Lo que el cliente espera pagar a una tienda con los datos que ve en pantalla. */
export function totalEsperado({ subtotal, envio, impuesto = 0, descuento = 0 }) {
  const tarifaEnvio = envio === null || envio === undefined ? DELIVERY_BASE_FEE : envio;
  return Math.max(0, subtotal + SERVICE_FEE + tarifaEnvio + impuesto - descuento);
}

/** ¿El total que calculó el servidor difiere del que se mostró? (diferencia en pesos) */
export function diferenciaDeTotal(totalServidor, esperado) {
  const d = Math.round(Number(totalServidor) - Number(esperado));
  return Number.isFinite(d) ? d : 0;
}
