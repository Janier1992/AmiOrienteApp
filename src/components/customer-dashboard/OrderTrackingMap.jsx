import React, { useState, useEffect } from 'react';
import { MapContainer, Marker, Popup, Polyline } from 'react-leaflet';
import MapTileLayer from '@/components/maps/MapTileLayer';
import 'leaflet/dist/leaflet.css';
import { deliveryPersonIcon } from '@/lib/maps/leafletIcons';
import { supabase } from '@/lib/customSupabaseClient';
import { parCoordenadas, parDeArreglo } from '@/lib/maps/coordenadas';


const OrderTrackingMap = ({ delivery }) => {
  const [deliveryPersonLocation, setDeliveryPersonLocation] = useState(null);
  const [ahora, setAhora] = useState(Date.now());
  // Se recalcula cada 15 s para que «hace N min» siga siendo cierto sin que llegue un dato nuevo.
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 15000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (!delivery || !delivery.delivery_person_id) return;

    // Fetch initial location
    const fetchInitialLocation = async () => {
      const { data } = await supabase
        .from('delivery_locations')
        .select('*')
        .eq('delivery_person_id', delivery.delivery_person_id)
        .single();
      
      const posicion = data && parCoordenadas(data.lat, data.lng);
      if (posicion) setDeliveryPersonLocation({ lat: posicion[0], lng: posicion[1], at: data.updated_at || null });
    };
    fetchInitialLocation();

    // Subscribe to real-time updates
    const channel = supabase
      .channel(`delivery-location-${delivery.delivery_person_id}`)
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'delivery_locations', 
          filter: `delivery_person_id=eq.${delivery.delivery_person_id}`
        },
        (payload) => {
          // Un evento sin coordenadas (fila borrada o incompleta) no debe romper el mapa.
          const posicion = parCoordenadas(payload.new?.lat, payload.new?.lng);
          if (posicion) setDeliveryPersonLocation({ lat: posicion[0], lng: posicion[1], at: payload.new?.updated_at || new Date().toISOString() });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [delivery]);
  
  const deliveryPosition = parDeArreglo(delivery?.delivery_coords);
  const pickupPosition = parDeArreglo(delivery?.pickup_coords);
  const hasDeliveryCoords = !!deliveryPosition;
  const personPosition = deliveryPersonLocation ? parCoordenadas(deliveryPersonLocation.lat, deliveryPersonLocation.lng) : null;

  // Basta con saber dónde va el domiciliario o dónde se entrega; la recogida es opcional.
  if (!hasDeliveryCoords && !personPosition) {
    return <div className="text-center text-sm text-muted-foreground">Aún no tenemos la ubicación de tu domiciliario. Aparecerá aquí cuando comience a moverse.</div>;
  }

  const minutos = deliveryPersonLocation?.at ? Math.max(0, Math.floor((ahora - new Date(deliveryPersonLocation.at).getTime()) / 60000)) : null;
  const desactualizada = minutos !== null && minutos >= 2;
  const centerPosition = personPosition || deliveryPosition;
  const routePositions = personPosition && deliveryPosition ? [personPosition, deliveryPosition] : [];

  return (
    <div className="space-y-2">
    <div className="h-64 w-full rounded-lg overflow-hidden border">
      <MapContainer center={centerPosition} zoom={14} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <MapTileLayer />
        {pickupPosition && (
          <Marker position={pickupPosition}>
            <Popup>Punto de Recogida</Popup>
          </Marker>
        )}
        {deliveryPosition && (
          <Marker position={deliveryPosition}>
            <Popup>Tu Ubicación</Popup>
          </Marker>
        )}
        {personPosition && (
          <Marker position={personPosition} icon={deliveryPersonIcon}>
            <Popup>Domiciliario</Popup>
          </Marker>
        )}
        {routePositions.length > 0 && (
            <Polyline pathOptions={{ color: 'blue' }} positions={routePositions} />
        )}
      </MapContainer>
    </div>
    {personPosition && (
      <p className={`text-xs ${desactualizada ? 'text-amber-700' : 'text-muted-foreground'}`} role="status">
        {minutos === null ? 'Ubicación del domiciliario en vivo.'
          : desactualizada ? `Última ubicación del domiciliario hace ${minutos} min. Puede tener la app en segundo plano o sin señal.`
          : 'Ubicación del domiciliario actualizada hace instantes.'}
      </p>
    )}
    </div>
  );
};

export default OrderTrackingMap;