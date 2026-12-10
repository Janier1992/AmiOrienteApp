import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/use-toast';
import { playNewOrderChime, showBrowserNotification } from '@/lib/orderAlerts';

/** Devuelve los pedidos de `pedidos` cuyo id no está en `conocidos` (Set). */
export const pedidosNuevos = (conocidos, pedidos) => pedidos.filter((p) => !conocidos.has(p.id));

/**
 * Avisa al domiciliario (mensaje, sonido y notificación del navegador) cuando aparece un
 * pedido disponible que no estaba en la lista anterior. La primera lista cargada solo fija
 * el punto de partida. `cargado` indica que la lista ya se obtuvo con éxito al menos una vez.
 */
export const useNewDeliveryAlerts = (pedidos, cargado) => {
  const conocidos = useRef(null);

  useEffect(() => {
    if (!cargado) return;
    const ids = new Set(pedidos.map((p) => p.id));
    if (conocidos.current === null) {
      conocidos.current = ids;
      return;
    }
    const nuevos = pedidosNuevos(conocidos.current, pedidos);
    conocidos.current = ids;
    if (nuevos.length === 0) return;
    const titulo = nuevos.length === 1 ? '¡Nuevo pedido disponible!' : `¡${nuevos.length} pedidos disponibles!`;
    const detalle = nuevos.length === 1
      ? `${nuevos[0].stores?.name || 'Un negocio'}${nuevos[0].zone_name ? ` · ${nuevos[0].zone_name}` : ''}`
      : 'Revisa la pestaña «Disponibles».';
    toast({ title: titulo, description: detalle });
    playNewOrderChime();
    showBrowserNotification(titulo, detalle);
  }, [pedidos, cargado]);
};
