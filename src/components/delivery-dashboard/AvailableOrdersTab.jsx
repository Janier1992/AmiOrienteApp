import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Truck, MapPin } from 'lucide-react';

const AvailableOrdersTab = ({ isConnected, orders, onAcceptOrder, onConnect }) => {
  if (orders.length === 0) {
    return (
      <div className="text-center py-12 bg-muted rounded-lg">
        <Truck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground font-medium">No hay pedidos disponibles por ahora.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Se puede ver qué hay disponible sin estar conectado; solo aceptar exige conexión. */}
      {!isConnected && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>Estás desconectado. Puedes ver los pedidos disponibles, pero debes conectarte para aceptarlos.</span>
          {/* En móvil el botón del menú lateral queda oculto: se ofrece aquí mismo */}
          {onConnect && <Button size="sm" onClick={onConnect} className="shrink-0">Conectarme</Button>}
        </div>
      )}
      {orders.map((order) => (
        <Card key={order.id} className="p-4">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold">Pedido #{order.id.substring(0, 8)}</p>
              <p className="text-sm text-muted-foreground">Recoger en: <span className="font-semibold">{order.stores?.name || 'N/A'}</span></p>
              {order.stores?.address && (
                <p className="text-xs text-muted-foreground"><MapPin className="inline h-3 w-3 mr-1" />{order.stores.address}</p>
              )}
              {order.zone_name && <p className="text-sm text-muted-foreground">Zona de entrega: <span className="font-semibold">{order.zone_name}</span></p>}
              <p className="text-sm text-muted-foreground mt-1">Domicilio: <span className="font-semibold">${Number(order.delivery_fee).toLocaleString('es-CO')}</span></p>
              <p className="text-lg font-bold text-green-700 dark:text-green-400">Ganas ${Number(order.driver_earning).toLocaleString('es-CO')}</p>
              {order.pay_cash && <p className="text-xs font-semibold text-white bg-blue-600 px-2 py-1 rounded-full inline-block mt-2">Cobrar en efectivo</p>}
              <p className="text-xs text-muted-foreground mt-2">La dirección y los datos del cliente los ves al aceptar.</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Button onClick={() => onAcceptOrder(order.id)} disabled={!isConnected} title={isConnected ? undefined : 'Conéctate para aceptar pedidos'}>Aceptar Pedido</Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default AvailableOrdersTab;