// Reglas puras del envío de avisos push (sin Deno ni red, para poder probarlas con vitest).

/** Recorta un texto para que quepa en una notificación. */
export const recortar = (texto, max = 100) => {
  const limpio = String(texto ?? '').replace(/\s+/g, ' ').trim();
  return limpio.length > max ? `${limpio.slice(0, max - 1)}…` : limpio;
};

/**
 * Quién recibe el aviso de un mensaje de chat: la otra parte del pedido.
 * @returns {{ userId: string, deQuien: 'cliente'|'domiciliario', url: string } | null}
 */
export const destinatarioDelChat = (llamadorId, pedido, entrega) => {
  const clienteId = pedido?.customer_id;
  const domiciliarioId = entrega?.delivery_person_id;
  if (!llamadorId || !clienteId || !domiciliarioId) return null;
  if (llamadorId === clienteId) return { userId: domiciliarioId, deQuien: 'cliente', url: '/#/domiciliario/dashboard' };
  if (llamadorId === domiciliarioId) return { userId: clienteId, deQuien: 'domiciliario', url: '/#/cliente/dashboard' };
  return null;
};

export const avisoDeChat = (deQuien, cuerpo, idPedido) => ({
  title: deQuien === 'cliente' ? 'Mensaje de tu cliente' : 'Mensaje de tu domiciliario',
  body: recortar(cuerpo),
  tag: `chat-${idPedido}`,
});

export const avisoPedidoListo = (nombreTienda, tarifa, idPedido) => ({
  title: '¡Nuevo pedido disponible!',
  body: recortar(`${nombreTienda || 'Un negocio'}${Number(tarifa) > 0 ? ` · Domicilio $${Number(tarifa).toLocaleString('es-CO')}` : ''}`),
  tag: `pedido-${idPedido}`,
  url: '/#/domiciliario/dashboard',
});

/** Un aviso solo se envía si el hecho que lo origina es reciente (evita repeticiones). */
export const esReciente = (fechaIso, ahora = Date.now(), maxSegundos = 120) => {
  const t = Date.parse(fechaIso);
  return Number.isFinite(t) && ahora - t >= -5000 && ahora - t <= maxSegundos * 1000;
};
