import React, { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Popup, useMap } from 'react-leaflet';
import MapTileLayer from '@/components/maps/MapTileLayer';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { parCoordenadas, parDeArreglo } from '@/lib/maps/coordenadas';
import { storeIcon, customerIcon, deliveryPersonIcon } from '@/lib/maps/leafletIcons';

const MapUpdater = ({ bounds }) => {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, bounds]);
  return null;
};

const DeliveryMap = ({ delivery }) => {
  // Coordenadas inválidas (null/undefined) no deben llegar a Leaflet: rompen la pantalla.
  // Se memorizan por valor para que las referencias no cambien en cada dibujo (evita reajustar el mapa sin parar).
  const pickupKey = JSON.stringify(delivery?.pickup_coords ?? null);
  const deliveryKey = JSON.stringify(delivery?.delivery_coords ?? null);
  const personLat = delivery?.delivery_person_location?.lat;
  const personLng = delivery?.delivery_person_location?.lng;
  const storePosition = useMemo(() => parDeArreglo(delivery?.pickup_coords), [pickupKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const customerPosition = useMemo(() => parDeArreglo(delivery?.delivery_coords), [deliveryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const deliveryPersonPosition = useMemo(() => {
    const par = parCoordenadas(personLat, personLng);
    return par ? { lat: par[0], lng: par[1] } : null;
  }, [personLat, personLng]);

  const bounds = useMemo(() => {
    const points = [];
    if (storePosition) points.push(storePosition);
    if (customerPosition) points.push(customerPosition);
    if (deliveryPersonPosition) {
        points.push([deliveryPersonPosition.lat, deliveryPersonPosition.lng]);
    }
    if (points.length < 2) return null;
    return L.latLngBounds(points);
  }, [storePosition, customerPosition, deliveryPersonPosition]);

  const centerPosition = storePosition || [6.15515, -75.37367];

  return (
    <div className="h-64 w-full rounded-lg overflow-hidden mt-4 border">
      <MapContainer center={centerPosition} zoom={13} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <MapTileLayer />
        {storePosition && (
          <Marker position={storePosition} icon={storeIcon}>
            <Popup>Recoger aquí: {delivery?.pickup_address}</Popup>
          </Marker>
        )}
        {customerPosition && (
          <Marker position={customerPosition} icon={customerIcon}>
            <Popup>Entregar aquí: {delivery?.delivery_address}</Popup>
          </Marker>
        )}
        {deliveryPersonPosition && (
            <Marker position={[deliveryPersonPosition.lat, deliveryPersonPosition.lng]} icon={deliveryPersonIcon}>
                <Popup>Tu ubicación actual</Popup>
            </Marker>
        )}
        <MapUpdater bounds={bounds} />
      </MapContainer>
    </div>
  );
};

export default DeliveryMap;