/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';

let capturado;
vi.mock('react-leaflet', () => ({
  TileLayer: (props) => { capturado = props; return null; },
  useMap: () => ({ invalidateSize: vi.fn() }),
}));
vi.mock('@/lib/maps/leafletIcons', () => ({}));
vi.mock('@/lib/maps/config', () => ({
  configuracionDeMapa: (env) => (env?.VITE_MAP_PROVIDER === 'osm'
    ? { proveedor: 'osm', url: 'https://osm/{z}/{x}/{y}.png', attribution: 'osm', maxZoom: 19 }
    : { proveedor: 'maptiler', url: 'https://maptiler/{z}/{x}/{y}.png', attribution: 'mt', maxZoom: 20 }),
}));

import MapTileLayer from '../MapTileLayer';

beforeEach(() => { capturado = null; vi.spyOn(console, 'warn').mockImplementation(() => {}); });

describe('MapTileLayer', () => {
  it('empieza con el proveedor principal', () => {
    render(<MapTileLayer />);
    expect(capturado.url).toContain('maptiler');
  });
  it('tras 3 fallos seguidos cambia al mapa alterno', () => {
    render(<MapTileLayer />);
    act(() => { capturado.eventHandlers.tileerror(); capturado.eventHandlers.tileerror(); });
    expect(capturado.url).toContain('maptiler');
    act(() => { capturado.eventHandlers.tileerror(); });
    expect(capturado.url).toContain('osm');
  });
  it('si llegan imágenes entre los fallos, el contador se reinicia y no cambia', () => {
    render(<MapTileLayer />);
    act(() => { capturado.eventHandlers.tileerror(); capturado.eventHandlers.tileerror(); capturado.eventHandlers.tileload(); capturado.eventHandlers.tileerror(); });
    expect(capturado.url).toContain('maptiler');
  });
});
