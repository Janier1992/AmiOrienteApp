import imagenSinFoto from '@/assets/placeholder.svg';
import React from 'react';
import DriverCard from '@/components/customer-dashboard/DriverCard';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

const OrderDetailsModal = ({ order, isOpen, onClose }) => (
  <Dialog open={isOpen} onOpenChange={onClose}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Detalles del Pedido #{order?.id.substring(0, 8)}</DialogTitle>
        <DialogDescription>
          Realizado el {new Date(order?.created_at).toLocaleString('es-CO')} en {order?.stores?.name}.
        </DialogDescription>
      </DialogHeader>
      {order && ['En curso', 'Entregado'].includes(order.status) && <DriverCard orderId={order.id} />}
      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
        {order?.order_items.map(item => (
          <div key={item.id} className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <img src={item.products?.image_url || imagenSinFoto} alt={item.products?.name} className="w-16 h-16 rounded-md object-cover" />
              <div>
                <p className="font-semibold">{item.products?.name}</p>
                <p className="text-sm text-muted-foreground">Cantidad: {item.quantity}</p>
              </div>
            </div>
            <p className="font-semibold">${(item.price * item.quantity).toLocaleString('es-CO')}</p>
          </div>
        ))}
      </div>
      <DialogFooter className="pt-4 border-t">
        <div className="w-full flex justify-between font-bold text-lg">
          <span>Total del Pedido:</span>
          <span>${Number(order?.total).toLocaleString('es-CO')}</span>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default OrderDetailsModal;