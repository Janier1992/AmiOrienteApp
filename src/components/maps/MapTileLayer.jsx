import React, { useEffect, useRef, useState } from 'react';
import { TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { configuracionDeMapa } from '@/lib/maps/config';
import '@/lib/maps/leafletIcons';

const CONFIG = configuracionDeMapa();
// Mapa alterno (OpenStreetMap): se usa solo si el proveedor principal deja de responder (llave vencida, cuota o caída).
const CONFIG_RESPALDO = configuracionDeMapa({ VITE_MAP_PROVIDER: 'osm' });
const ERRORES_PARA_CAMBIAR = 3;

/**
 * Cuando el mapa está dentro de una ventana emergente (turismo) Leaflet lo mide mientras la ventana
 * todavía se anima y puede quedar con tamaño incorrecto (fondo gris o mapa cortado). Se recalcula el tamaño
 * poco después de abrirse y cuando cambia el de la pantalla.
 */
const AjustarTamano = () => {
  const map = useMap();
  useEffect(() => {
    const recalcular = () => map.invalidateSize();
    const t1 = setTimeout(recalcular, 50);
    const t2 = setTimeout(recalcular, 350);
    window.addEventListener('resize', recalcular);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', recalcular);
    };
  }, [map]);
  return null;
};

/**
 * Capa de imágenes del mapa según el proveedor configurado (ver lib/maps/config).
 * Si el proveedor principal falla varias veces seguidas, cambia sola al mapa alterno para que la persona
 * nunca vea un mapa en blanco (los puntos del negocio, del cliente y del domiciliario siguen visibles).
 */
export default function MapTileLayer() {
  const [usarRespaldo, setUsarRespaldo] = useState(false);
  const erroresSeguidos = useRef(0);
  const config = usarRespaldo ? CONFIG_RESPALDO : CONFIG;

  const alFallar = () => {
    erroresSeguidos.current += 1;
    if (!usarRespaldo && CONFIG.proveedor !== 'osm' && erroresSeguidos.current >= ERRORES_PARA_CAMBIAR) {
      console.warn('[mapa] el proveedor principal no responde; se usa el mapa alterno.');
      setUsarRespaldo(true);
    }
  };

  return (
    <>
      <TileLayer
        key={usarRespaldo ? 'respaldo' : 'principal'}
        attribution={config.attribution}
        url={config.url}
        maxZoom={config.maxZoom}
        eventHandlers={{ tileerror: alFallar, tileload: () => { erroresSeguidos.current = 0; } }}
      />
      <AjustarTamano />
    </>
  );
}
