// Lógica pura de la integración con Wompi (sin Deno ni red, para probarla con vitest).
// Referencia: documentación de Wompi Colombia (Widget & Checkout Web, Eventos, Transacciones).

export const MONEDA = 'COP';

/** 'production' si la llave pública es de producción (pub_prod_…); 'sandbox' si es de pruebas (pub_test_…). */
export const ambienteDeLlave = (llavePublica) => {
  if (String(llavePublica).startsWith('pub_prod_')) return 'production';
  if (String(llavePublica).startsWith('pub_test_')) return 'sandbox';
  return 'desconocido';
};

export const urlBaseApi = (llavePublica) =>
  ambienteDeLlave(llavePublica) === 'sandbox' ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1';

/** Pesos a centavos, sin errores de punto flotante. */
export const aCentavos = (pesos) => Math.round(Number(pesos) * 100);

export const sha256Hex = async (texto) => {
  const datos = new TextEncoder().encode(texto);
  const resumen = await crypto.subtle.digest('SHA-256', datos);
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Comparación de texto en tiempo constante (evita filtrar el valor correcto por el tiempo de respuesta). */
export const igualesEnTiempoConstante = (a, b) => {
  const x = String(a ?? '');
  const y = String(b ?? '');
  let diferencia = x.length ^ y.length;
  const largo = Math.max(x.length, y.length);
  for (let i = 0; i < largo; i += 1) diferencia |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diferencia === 0;
};

/** Firma de integridad del checkout: SHA256(referencia + monto en centavos + moneda + secreto de integridad). */
export const firmaDeIntegridad = ({ referencia, montoEnCentavos, moneda = MONEDA, secreto }) =>
  sha256Hex(`${referencia}${montoEnCentavos}${moneda}${secreto}`);

/** Referencia única de un intento de pago (≤ 64 caracteres). */
export const crearReferencia = (idPedido, ahora = Date.now()) =>
  `AMIO-${String(idPedido).replace(/-/g, '').slice(0, 12)}-${ahora.toString(36)}`;

/** URL del Web Checkout de Wompi con la firma, lista para redirigir al cliente. */
export const urlDelCheckout = ({ llavePublica, referencia, montoEnCentavos, firma, urlRetorno }) => {
  const params = new URLSearchParams({
    'public-key': llavePublica,
    currency: MONEDA,
    'amount-in-cents': String(montoEnCentavos),
    reference: referencia,
    'signature:integrity': firma,
    'redirect-url': urlRetorno,
  });
  return `https://checkout.wompi.co/p/?${params.toString()}`;
};

const leerRuta = (objeto, ruta) => String(ruta).split('.').reduce((acc, clave) => (acc == null ? acc : acc[clave]), objeto);

/** Checksum esperado de un evento: SHA256(valores de signature.properties en orden + timestamp + secreto de eventos). */
export const checksumDeEvento = (evento, secretoEventos) => {
  const propiedades = evento?.signature?.properties;
  if (!Array.isArray(propiedades) || propiedades.length === 0) return Promise.resolve(null);
  const valores = propiedades.map((p) => leerRuta(evento.data, p)).map((v) => (v == null ? '' : String(v))).join('');
  return sha256Hex(`${valores}${evento.timestamp}${secretoEventos}`);
};

/** ¿El evento viene de Wompi? Compara el checksum calculado con el que trae el evento (cuerpo o cabecera). */
export const eventoEsAutentico = async (evento, secretoEventos, checksumCabecera = null) => {
  if (!secretoEventos) return false;
  const esperado = await checksumDeEvento(evento, secretoEventos);
  const recibido = String(checksumCabecera || evento?.signature?.checksum || '').toLowerCase();
  if (!esperado || !recibido) return false;
  return igualesEnTiempoConstante(esperado.toLowerCase(), recibido);
};

/** Datos de la transacción de un evento `transaction.updated` o de la respuesta de la API. */
export const extraerTransaccion = (origen) => {
  const t = origen?.data?.transaction ?? origen?.data ?? origen?.transaction ?? null;
  if (!t || typeof t !== 'object') return null;
  return {
    id: t.id ?? null,
    referencia: t.reference ?? null,
    estado: String(t.status ?? '').toUpperCase(),
    montoEnCentavos: t.amount_in_cents ?? t.amountInCents ?? null,
    moneda: t.currency ?? null,
    metodo: t.payment_method_type ?? t.paymentMethodType ?? null,
  };
};

export const ESTADOS_FINALES_FALLIDOS = ['DECLINED', 'VOIDED', 'ERROR'];
