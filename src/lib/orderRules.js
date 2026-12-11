/**
 * Reglas de estado de los pedidos que comparten la interfaz y las pruebas.
 * Las reglas definitivas viven en la base de datos (cancel_order, protect_orders_write);
 * esto solo decide qué botones mostrar.
 */

/** Pedidos nuevos que el negocio todavía no ha confirmado. */
export const NEW_ORDER_STATUSES = ['Nuevo', 'Pendiente', 'Pendiente de pago en efectivo'];

/** Pago en línea sin completar: solo lo ve su cliente; el negocio no recibe aviso hasta que se apruebe. */
export const AWAITING_PAYMENT_STATUS = 'Esperando pago';

/** El cliente puede cancelar mientras el negocio no haya empezado a prepararlo. */
export const CUSTOMER_CANCELABLE_STATUSES = [...NEW_ORDER_STATUSES, AWAITING_PAYMENT_STATUS, 'Confirmado'];

/** El negocio puede cancelar hasta que el domiciliario recoge el pedido. */
export const STORE_CANCELABLE_STATUSES = [...CUSTOMER_CANCELABLE_STATUSES, 'En preparación', 'Listo para recogida'];

/** Estados finales: el pedido ya no está en curso. */
export const FINAL_STATUSES = ['Entregado', 'Cancelado'];

/**
 * Tipo de pedido: «domicilio» (lo crea el cliente desde el carrito y lo entrega un
 * domiciliario) o «mostrador» (punto de venta, mesas y reservas de hotel que registra el
 * negocio). La base de datos guarda el valor en orders.channel; si falta (datos cargados
 * antes de la migración 20261023) se deduce igual que hace ella.
 */
export const orderChannel = (order) => {
  if (order?.channel) return order.channel;
  const sinCliente = !order?.customer_id;
  const dirJson = String(order?.delivery_address ?? '').trim().startsWith('{');
  return sinCliente || dirJson ? 'mostrador' : 'domicilio';
};

/**
 * Nombre con el que el negocio ve al cliente de un pedido: el de la venta en mostrador (punto de
 * venta, mesas, hotel), el de su perfil o, si falta, un texto según el tipo de pedido. Un pedido a
 * domicilio siempre es de un cliente registrado: nunca se rotula «de mostrador».
 */
export const nombreDelCliente = (order) => {
  try {
    const dir = String(order?.delivery_address ?? '');
    if (dir.startsWith('{')) {
      const nombre = JSON.parse(dir)?.guest?.name;
      if (nombre) return nombre;
    }
  } catch { /* dirección en texto normal */ }
  if (order?.profiles?.full_name) return order.profiles.full_name;
  return orderChannel(order) === 'mostrador' ? 'Venta en mostrador' : 'Cliente sin nombre';
};

const ORDEN_DE_ESTADOS = ['Confirmado', 'En preparación', 'Listo para recogida', 'En curso', 'Entregado'];

/**
 * Estados a los que el NEGOCIO puede llevar un pedido desde el actual (solo hacia adelante).
 * A domicilio llega hasta «Listo para recogida»: «En curso» y «Entregado» los marca el
 * domiciliario. En mostrador puede cerrar la venta. Es el mismo mapa que valida la base de
 * datos (order_staff_transition_allowed); aquí solo decide qué opciones se muestran.
 */
export const nextStoreStatuses = (order) => {
  const esNuevo = NEW_ORDER_STATUSES.includes(order?.status);
  const actual = esNuevo ? -1 : ORDEN_DE_ESTADOS.indexOf(order?.status);
  if (!esNuevo && actual === -1) return []; // «Cancelado» o un estado desconocido: nada que avanzar
  const tope = orderChannel(order) === 'mostrador' ? ORDEN_DE_ESTADOS.length - 1 : 2;
  return ORDEN_DE_ESTADOS.slice(actual + 1, tope + 1);
};

export const isActiveOrder = (order) => !FINAL_STATUSES.includes(order?.status);
export const isNewOrder = (order) => NEW_ORDER_STATUSES.includes(order?.status);

/** Cómo se paga el pedido, para mostrarlo al negocio y al domiciliario (null si no se sabe). */
export const etiquetaDePago = (order) => {
  if (order?.payment_method === 'wompi') return order?.paid_at || order?.status !== AWAITING_PAYMENT_STATUS ? 'Pagado en línea' : 'Pago en línea pendiente';
  if (order?.payment_method === 'efectivo') return 'Pago en efectivo';
  return null;
};
