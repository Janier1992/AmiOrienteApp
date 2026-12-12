/**
 * Da a los datos del domiciliario la forma que esperan sus pantallas.
 *
 * El servicio devuelve filas de `deliveries` con el pedido anidado (`orders`). Las
 * pantallas «En curso», «Historial» y «Ganancias» trabajan con el PEDIDO y leen de él:
 *   - `order.deliveries`: la fila de la entrega (dirección de recogida y de entrega).
 *     Es un objeto, no una lista: `order.deliveries?.pickup_address`.
 *   - `order.id`, `order.created_at`, `order.delivered_at`, `order.delivery_payouts`.
 * Antes se envolvía la entrega en una lista (`deliveries: [fila]`) y el historial
 * perdía el id y la liquidación: «En curso» mostraba «N/A» en las direcciones, el
 * historial fallaba al abrirse y «Ganancias» siempre salía en $0.
 */

/** Entrega en curso → lista con un pedido (o vacía). */
export function formatearEntregaActual(entrega) {
  if (!entrega?.orders) return [];
  const { orders, ...fila } = entrega;
  // Puntos del mapa: la entrega guarda el de entrega; el de recogida sale de la ubicación real del negocio.
  const par = (a, b) => (a != null && b != null && Number.isFinite(Number(a)) && Number.isFinite(Number(b)) ? [Number(a), Number(b)] : null);
  const pickup = (Array.isArray(fila.pickup_coords) && fila.pickup_coords.length >= 2 ? fila.pickup_coords : null)
    ?? par(orders.stores?.latitude, orders.stores?.longitude);
  const entrega_ = (Array.isArray(fila.delivery_coords) && fila.delivery_coords.length >= 2 ? fila.delivery_coords : null)
    ?? par(orders.delivery_lat, orders.delivery_lng);
  return [{ ...orders, deliveries: { ...fila, pickup_coords: pickup, delivery_coords: entrega_ } }];
}

/** Historial de entregas → lista de pedidos con la liquidación y las fechas de la entrega. */
export function formatearHistorial(historial) {
  return (historial || []).map(({ orders, ...fila }) => ({
    ...orders,
    id: fila.order_id ?? orders?.id ?? fila.id,
    created_at: fila.created_at ?? orders?.created_at,
    delivered_at: fila.delivered_at,
    delivery_payouts: fila.delivery_payouts,
    deliveries: fila,
  }));
}
