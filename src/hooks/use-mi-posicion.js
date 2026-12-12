import { useEffect, useState } from 'react';

/**
 * Posición real del aparato en vivo (GPS), solo mientras el componente está en pantalla.
 * No envía nada a ningún servidor: sirve para dibujar «Tu ubicación actual» en el mapa del domiciliario.
 * @param {boolean} [activo=true]
 * @returns {{lat:number,lng:number,precision:number}|null}
 */
export const useMiPosicion = (activo = true) => {
  const [posicion, setPosicion] = useState(null);

  useEffect(() => {
    if (!activo || typeof navigator === 'undefined' || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => setPosicion({ lat: coords.latitude, lng: coords.longitude, precision: Math.round(coords.accuracy || 0) }),
      () => { /* sin permiso o sin señal: el mapa sigue mostrando los demás puntos */ },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [activo]);

  return posicion;
};
