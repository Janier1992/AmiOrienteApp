import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { History, ChevronRight } from 'lucide-react';
import DeliveryDetailDialog from '@/components/delivery-dashboard/DeliveryDetailDialog';

const HistoryOrdersTab = ({ orders }) => {
  const [seleccionado, setSeleccionado] = useState(null);

  if (orders.length === 0) {
    return (
      <div className="text-center py-12 bg-muted rounded-lg">
        <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground font-medium">Aún no has completado entregas.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Toca una entrega para ver todo lo que se realizó (respaldo).</p>
      {orders.map((order) => (
        <button
          key={order.id}
          type="button"
          onClick={() => setSeleccionado(order.id)}
          className="block w-full text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          aria-label={`Ver detalle del pedido ${order.id.substring(0, 8)}`}
        >
          <Card className="p-4 bg-green-50 border-green-200 hover:bg-green-100 transition-colors">
            <div className="flex justify-between items-center gap-2">
              <div>
                <p className="font-bold text-foreground">Pedido #{order.id.substring(0, 8)}</p>
                <p className="text-sm text-muted-foreground">Entregado el {new Date(order.delivered_at || order.created_at).toLocaleDateString('es-CO')}</p>
              </div>
              <div className="flex items-center gap-1">
                <p className="text-lg font-bold text-green-700 dark:text-green-400">${Number(order.total).toLocaleString('es-CO')}</p>
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </div>
            </div>
          </Card>
        </button>
      ))}
      <DeliveryDetailDialog orderId={seleccionado} open={!!seleccionado} onOpenChange={(abierto) => !abierto && setSeleccionado(null)} />
    </div>
  );
};

export default HistoryOrdersTab;
