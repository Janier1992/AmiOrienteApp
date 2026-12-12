import React, { useState, useEffect } from 'react';
import { MapContainer, Marker, Popup, Polyline } from 'react-leaflet';
import MapTileLayer from '@/components/maps/MapTileLayer';
import 'leaflet/dist/leaflet.css';
import { deliveryPersonIcon } from '@/lib/maps/leafletIcons';
import { supabase } from '@/lib/customSupabaseClient';
import { parCoordenadas, parDeArreglo } from '@/lib/maps/coordenadas';


const OrderTrackingMap = ({ delivery }) => {
  const [deliveryPersonLocation, setDeliveryPersonLocation] = useState(null);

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
      if (posicion) setDeliveryPersonLocation({ lat: posicion[0], lng: posicion[1] });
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
          if (posicion) setDeliveryPersonLocation({ lat: posicion[0], lng: posicion[1] });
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

  const centerPosition = personPosition || deliveryPosition;
  const routePositions = personPosition && deliveryPosition ? [personPosition, deliveryPosition] : [];

  return (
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
  );
};

export default OrderTrackingMap;