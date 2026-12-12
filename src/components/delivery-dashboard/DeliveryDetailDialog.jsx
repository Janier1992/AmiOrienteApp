import React, { useCallback, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { deliveryService } from '@/services/deliveryService';
import { chatService } from '@/services/chatService';
import FotoDeEntrega from '@/components/shared/FotoDeEntrega';
import { CHAT_RETENTION_DAYS } from '@/lib/orderChat';

const dinero = (v) => `$${Number(v || 0).toLocaleString('es-CO')}`;
const fechaHora = (v) => (v ? new Date(v).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const PAGO = { efectivo: 'Efectivo al recibir', wompi: 'Pago en línea (ya estaba pagado)' };
const LIQUIDACION = { pending: 'Pendiente de pago', paid: 'Ya pagado' };

/**
 * Respaldo de una entrega completada: todo lo que pasó, para consultarlo si hay una reclamación.
 * Abre al tocar una entrega del historial. El chat se conserva solo unos días (lo borra el servidor).
 */
const DeliveryDetailDialog = ({ orderId, open, onOpenChange }) => {
  const [detalle, setDetalle] = useState(null);
  const [mensajes, setMensajes] = useState(null); // null = sin conversación disponible
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    if (!orderId) return;
    setCargando(true);
    setError(null);
    try {
      setDetalle(await deliveryService.obtenerDetalleDeEntrega(orderId));
      try {
        setMensajes(await chatService.obtenerMensajes(orderId));
      } catch {
        setMensajes(null);
      }
    } catch (e) {
      setDetalle(null);
      setError(e.message || 'No se pudo cargar el detalle.');
    } finally {
      setCargando(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (open) cargar();
    else { setDetalle(null); setMensajes(null); setError(null); }
  }, [open, cargar]);

  const pago = detalle?.payout;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Entrega #{orderId?.substring(0, 8)}</DialogTitle>
          <DialogDescription>Respaldo de lo que se realizó en esta entrega.</DialogDescription>
        </DialogHeader>

        {cargando && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Cargando…</p>}
        {error && (
          <div className="space-y-2" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={cargar}>Reintentar</Button>
          </div>
        )}

        {detalle && (
          <div className="space-y-4 text-sm">
            <section aria-label="Resumen">
              <p><span className="font-medium">Negocio:</span> {detalle.store_name}</p>
              <p><span className="font-medium">Entregado en:</span> {detalle.delivery_address}</p>
              <p><span className="font-medium">Pago del pedido:</span> {PAGO[detalle.payment_method] || detalle.payment_method || '—'}</p>
              <p><span className="font-medium">Total del pedido:</span> {dinero(detalle.total)} · Domicilio {dinero(detalle.delivery_fee)}</p>
            </section>

            <section aria-label="Tiempos">
              <h3 className="font-semibold">Tiempos</h3>
              <ul className="mt-1 space-y-0.5">
                <li>Pedido hecho: {fechaHora(detalle.ordered_at)}</li>
                <li>Aceptado: {fechaHora(detalle.assigned_at)}</li>
                <li>Recogido: {fechaHora(detalle.picked_up_at)}</li>
                <li>Entregado: {fechaHora(detalle.delivered_at)}</li>
              </ul>
            </section>

            <section aria-label="Productos">
              <h3 className="font-semibold">Productos</h3>
              <ul className="mt-1 space-y-0.5">
                {(detalle.items || []).map((it, i) => (
                  <li key={`${it.name}-${i}`} className="flex justify-between gap-2">
                    <span>{it.quantity} × {it.name}</span><span>{dinero(Number(it.price) * Number(it.quantity))}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label="Mi ganancia">
              <h3 className="font-semibold">Mi ganancia</h3>
              <p>{pago ? `${dinero(pago.amount)} · ${LIQUIDACION[pago.status] || pago.status}${pago.paid_at ? ` (${fechaHora(pago.paid_at)})` : ''}` : 'Aún sin liquidación registrada.'}</p>
            </section>

            <section aria-label="Foto de la entrega">
              <h3 className="font-semibold">Foto de la entrega</h3>
              {detalle.proof_path
                ? <div className="mt-1"><FotoDeEntrega ruta={detalle.proof_path} /><p className="mt-1 text-xs text-muted-foreground">Tomada: {fechaHora(detalle.proof_taken_at)}</p></div>
                : <p className="text-muted-foreground">No se tomó foto en esta entrega.</p>}
            </section>

            <section aria-label="Conversación">
              <h3 className="font-semibold">Conversación con el cliente</h3>
              {mensajes && mensajes.length > 0 ? (
                <div className="mt-1 max-h-48 space-y-1 overflow-y-auto rounded-md border bg-muted/30 p-2" role="log">
                  {mensajes.map((m) => (
                    <div key={m.id}>
                      <span className="font-medium">{m.sender_role === 'domiciliario' ? 'Tú' : 'Cliente'}</span>{' '}
                      <span className="text-xs text-muted-foreground">{fechaHora(m.created_at)}</span>
                      {m.image_path && <FotoDeEntrega ruta={m.image_path} className="mt-1 max-h-32 rounded-md object-cover" />}
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No hay mensajes guardados (el chat se elimina {CHAT_RETENTION_DAYS} días después de la entrega).</p>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default DeliveryDetailDialog;
