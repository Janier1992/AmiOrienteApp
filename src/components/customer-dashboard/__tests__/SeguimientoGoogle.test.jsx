/* eslint-disable import/first -- los mocks de vitest van antes de importar los componentes */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';

const gm = vi.hoisted(() => ({ fitBounds: vi.fn(), panTo: vi.fn(), eventos: {}, ubicacion: null, ruta: null }));
vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children, onError }) => { gm.eventos.onError = onError; return <div data-testid="api">{children}</div>; },
  Map: ({ children, onDragstart, gestureHandling }) => { gm.eventos.onDragstart = onDragstart; return <div data-testid="mapa" data-gestos={gestureHandling}>{children}</div>; },
  AdvancedMarker: ({ position, title, children }) => <div data-testid="marcador" data-titulo={title} data-pos={`${position.lat},${position.lng}`}>{children}</div>,
  useMap: () => ({ fitBounds: gm.fitBounds, panTo: gm.panTo }),
}));
vi.mock('@/hooks/use-ubicacion-en-vivo', () => ({ useUbicacionEnVivo: () => ({ ubicacion: gm.ubicacion, conexion: 'vivo' }) }));
vi.mock('@/hooks/use-posicion-animada', () => ({ usePosicionAnimada: (p) => p }));
vi.mock('@/hooks/use-ruta-google', () => ({ useRutaGoogle: () => gm.ruta }));

import OrderTrackingMapGoogle from '../OrderTrackingMapGoogle';
import LineaDeEstado, { pasoDeLaEntrega } from '../LineaDeEstado';

const entrega = { delivery_person_id: 'd1', status: 'Recogido', delivery_coords: [6.18, -75.33], pickup_coords: [6.17, -75.34] };

beforeEach(() => {
  vi.stubEnv('VITE_MAP_PROVIDER', 'google');
  vi.stubEnv('VITE_GOOGLE_MAPS_KEY', 'llave-de-prueba');
  gm.ubicacion = { lat: 6.175, lng: -75.335, at: new Date().toISOString() };
  gm.ruta = null;
  gm.eventos = {};
  vi.clearAllMocks();
  window.google = { maps: { LatLngBounds: class { constructor() { this.p = []; } extend(x) { this.p.push(x); } }, Polyline: class { setMap() {} } } };
});
afterEach(() => { vi.unstubAllEnvs(); delete window.google; });

describe('OrderTrackingMapGoogle', () => {
  it('dibuja negocio, cliente y domiciliario con su nombre accesible', () => {
    render(<OrderTrackingMapGoogle delivery={entrega} />);
    const titulos = screen.getAllByTestId('marcador').map((m) => m.getAttribute('data-titulo'));
    expect(titulos).toEqual(['Negocio (punto de recogida)', 'Tu ubicación de entrega', 'Tu domiciliario']);
    expect(screen.getByRole('img', { name: 'Domiciliario' })).toBeTruthy();
  });

  it('muestra la línea de estado y, sin ruta, la distancia en línea recta como aproximada', () => {
    render(<OrderTrackingMapGoogle delivery={entrega} />);
    expect(screen.getByLabelText('Estado del pedido')).toBeTruthy();
    expect(screen.getByText(/en línea recta/)).toBeTruthy();
    expect(screen.getByText(/\(aproximado\)/)).toBeTruthy();
  });

  it('con ruta por calles usa su distancia y su tiempo con tráfico', () => {
    gm.ruta = { puntos: [[6.175, -75.335], [6.18, -75.33]], metros: 1800, segundos: 420 };
    render(<OrderTrackingMapGoogle delivery={entrega} />);
    expect(screen.getByText(/A 1,8 km por calles/)).toBeTruthy();
    expect(screen.getByText(/llega a ti en ≈ 7 min \(con tráfico\)/)).toBeTruthy();
  });

  it('yendo al negocio el tiempo es «al negocio»', () => {
    render(<OrderTrackingMapGoogle delivery={{ ...entrega, status: 'Asignado' }} />);
    expect(screen.getByText('Tu domiciliario va al negocio por tu pedido')).toBeTruthy();
    expect(screen.getByText(/llega al negocio en/)).toBeTruthy();
  });

  it('seguir al domiciliario: acompaña, se pausa al arrastrar y se reanuda con el botón', () => {
    render(<OrderTrackingMapGoogle delivery={entrega} />);
    expect(gm.panTo).toHaveBeenCalledWith({ lat: 6.175, lng: -75.335 });
    const seguir = screen.getByRole('button', { name: 'Seguir al domiciliario' });
    expect(seguir.getAttribute('aria-pressed')).toBe('true');
    act(() => gm.eventos.onDragstart());
    expect(seguir.getAttribute('aria-pressed')).toBe('false');
    gm.panTo.mockClear();
    fireEvent.click(seguir);
    expect(gm.panTo).toHaveBeenCalled();
  });

  it('«Ver todo» encuadra los puntos y la pantalla completa se abre y cierra con Escape', () => {
    render(<OrderTrackingMapGoogle delivery={entrega} />);
    gm.fitBounds.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todo el recorrido' }));
    expect(gm.fitBounds).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Mapa en pantalla completa' }));
    expect(screen.getByTestId('contenedor-mapa').className).toMatch(/fixed inset-0/);
    expect(screen.getByTestId('mapa').getAttribute('data-gestos')).toBe('greedy');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('contenedor-mapa').className).not.toMatch(/fixed/);
  });

  it('si Google no carga (error del cargador o llave rechazada) avisa para volver al mapa anterior', () => {
    const alFallar = vi.fn();
    render(<OrderTrackingMapGoogle delivery={entrega} alFallar={alFallar} />);
    act(() => gm.eventos.onError(new Error('x')));
    expect(alFallar).toHaveBeenCalledTimes(1);
    act(() => window.gm_authFailure());
    expect(alFallar).toHaveBeenCalledTimes(2);
  });

  it('sin ninguna coordenada explica que aún no hay ubicación', () => {
    gm.ubicacion = null;
    render(<OrderTrackingMapGoogle delivery={{ delivery_person_id: 'd1' }} />);
    expect(screen.getByText(/Aún no tenemos la ubicación de tu domiciliario/)).toBeTruthy();
  });
});

describe('LineaDeEstado', () => {
  it('asignado: el paso 2 es el actual; recogido y en camino avanzan', () => {
    expect(pasoDeLaEntrega('Asignado')).toBe(1);
    expect(pasoDeLaEntrega('Recogido')).toBe(2);
    expect(pasoDeLaEntrega('En camino')).toBe(3);
    expect(pasoDeLaEntrega('Entregado')).toBe(4);
    expect(pasoDeLaEntrega(undefined)).toBe(1);
  });
  it('marca el paso actual para lectores de pantalla', () => {
    render(<LineaDeEstado estadoEntrega="En camino" />);
    const actual = screen.getByText('En camino').closest('li');
    expect(actual.getAttribute('aria-current')).toBe('step');
  });
});
