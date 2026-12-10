import React, { useEffect } from 'react';
import { TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { configuracionDeMapa } from '@/lib/maps/config';
import '@/lib/maps/leafletIcons';

const CONFIG = configuracionDeMapa();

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

/** Capa de imágenes del mapa según el proveedor configurado (ver lib/maps/config). */
export default function MapTileLayer() {
  return (
    <>
      <TileLayer attribution={CONFIG.attribution} url={CONFIG.url} maxZoom={CONFIG.maxZoom} />
      <AjustarTamano />
    </>
  );
}
