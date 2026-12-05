import React from 'react';
import { TileLayer } from 'react-leaflet';
import { configuracionDeMapa } from '@/lib/maps/config';

const CONFIG = configuracionDeMapa();

/** Capa de imágenes del mapa según el proveedor configurado (ver lib/maps/config). */
export default function MapTileLayer() {
  return <TileLayer attribution={CONFIG.attribution} url={CONFIG.url} maxZoom={CONFIG.maxZoom} />;
}
