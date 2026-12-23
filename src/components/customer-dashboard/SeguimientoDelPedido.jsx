import React, { Suspense, lazy, useState } from 'react';
import OrderTrackingMap from './OrderTrackingMap';
import { usarGoogleMaps } from '@/lib/maps/config';

// El mapa de Google se descarga solo si está activado (proveedor «google» y llave): quien no lo usa no baja ese código.
const OrderTrackingMapGoogle = lazy(() => import('./OrderTrackingMapGoogle'));

/**
 * Seguimiento en vivo del pedido: usa Google Maps cuando está configurado y, si no (o si Google falla al cargar),
 * el mapa anterior con Leaflet. Así una llave mal puesta nunca deja al cliente sin mapa.
 */
const SeguimientoDelPedido = ({ delivery }) => {
  const [googleFallo, setGoogleFallo] = useState(false);
  if (!usarGoogleMaps() || googleFallo) return <OrderTrackingMap delivery={delivery} />;
  return (
    <Suspense fallback={<div className="h-72 w-full animate-pulse rounded-lg bg-muted md:h-96" role="status" aria-label="Cargando el mapa" />}>
      <OrderTrackingMapGoogle delivery={delivery} alFallar={() => setGoogleFallo(true)} />
    </Suspense>
  );
};

export default SeguimientoDelPedido;
