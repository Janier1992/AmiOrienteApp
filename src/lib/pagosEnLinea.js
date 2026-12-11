/**
 * Pago en línea con Wompi (cliente). Las funciones del servidor crean el pago, firman el checkout
 * y confirman el resultado; aquí solo se llaman y se traduce el error a un mensaje claro.
 */
import { supabase } from '@/lib/customSupabaseClient';

export const ESTADO_ESPERANDO_PAGO = 'Esperando pago';

const mensajeDeError = async (error) => {
  try {
    const cuerpo = await error?.context?.json?.();
    if (cuerpo?.error) return cuerpo.error;
  } catch { /* sin cuerpo legible */ }
  return error?.message || 'No se pudo iniciar el pago en línea.';
};

/** Devuelve la URL del checkout de Wompi para pagar un pedido «Esperando pago». */
export const iniciarPagoEnLinea = async (idPedido) => {
  const { data, error } = await supabase.functions.invoke('wompi-create-checkout', { body: { order_id: idPedido } });
  if (error) throw new Error(await mensajeDeError(error));
  if (!data?.url) throw new Error('No se pudo abrir el pago en línea. Intenta de nuevo.');
  return data.url;
};

/** Pide al servidor que confirme con Wompi el resultado del pago y devuelve el estado actual. */
export const confirmarPagoEnLinea = async (idPedido, idTransaccion = null) => {
  const { data, error } = await supabase.functions.invoke('wompi-reconcile', {
    body: { order_id: idPedido, transaction_id: idTransaccion },
  });
  if (error) throw new Error(await mensajeDeError(error));
  return { pedido: data?.order_status ?? null, pago: data?.payment_status ?? null };
};

/** Estado de lo que ve el cliente tras volver de Wompi: 'aprobado' | 'rechazado' | 'pendiente' | 'cancelado'. */
export const resultadoDelPago = ({ pedido, pago }) => {
  if (pago === 'APPROVED' || (pedido && pedido !== ESTADO_ESPERANDO_PAGO && pedido !== 'Cancelado')) return 'aprobado';
  if (pedido === 'Cancelado') return 'cancelado';
  if (pago === 'DECLINED' || pago === 'VOIDED' || pago === 'ERROR') return 'rechazado';
  return 'pendiente';
};

/** Lee order_id e id de transacción del retorno de Wompi (el id puede venir tras «?» o «&»). */
export const leerRetornoDePago = (texto) => {
  const s = String(texto || '');
  const pedido = s.match(/order_id=([0-9a-fA-F-]{36})/)?.[1] ?? null;
  const transaccion = s.match(/[?&]id=([A-Za-z0-9_-]{4,80})/)?.[1] ?? null;
  return { pedido, transaccion };
};
