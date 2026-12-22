/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';

const mapa = vi.hoisted(() => ({
  panTo: vi.fn(), fitBounds: vi.fn(), invalidateSize: vi.fn(),
  scrollWheelZoom: { enable: vi.fn(), disable: vi.fn() },
  eventos: {},
}));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="mapa">{children}</div>,
  Marker: ({ position }) => <div data-testid="marcador" data-pos={position.join(',')} />,
  Popup: () => null, Polyline: () => null,
  useMap: () => mapa,
  useMapEvents: (h) => { Object.assign(mapa.eventos, h); return mapa; },
}));
vi.mock('@/components/maps/MapTileLayer', () => ({ default: () => null }));
// La animación del pin se prueba aparte (use-posicion-animada.test.jsx): aquí el pin va directo al punto.
vi.mock('@/hooks/use-posicion-animada', () => ({ usePosicionAnimada: (p) => p }));
vi.mock('@/lib/maps/leafletIcons', () => ({ deliveryPersonIcon: {}, storeIcon: {}, customerIcon: {} }));

let fila;
let alEvento;
let alEstado;
const removeChannel = vi.fn();
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: fila }) }) }) }),
    channel: () => ({
      on(_t, _f, cb) { alEvento = cb; return this; },
      subscribe(cb) { alEstado = cb; return {}; },
    }),
    removeChannel: (...a) => removeChannel(...a),
  },
}));

import OrderTrackingMap from '../OrderTrackingMap';

const entrega = { delivery_person_id: 'd1', status: 'En camino', delivery_coords: [6.16, -75.37], pickup_coords: [6.17, -75.34] };
beforeEach(() => {
  vi.clearAllMocks();
  mapa.eventos = {};
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-12T20:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('OrderTrackingMap', () => {
  it('ubicación reciente: lo dice', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    expect((await screen.findByRole('status')).textContent).toMatch(/actualizada hace instantes/);
  });

  it('ubicación vieja (app en segundo plano o sin señal): avisa cuántos minutos', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:55:00Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/hace 5 min/));
  });

  it('sin ninguna coordenada explica que aún no hay ubicación', () => {
    fila = null;
    render(<OrderTrackingMap delivery={{ delivery_person_id: 'd1' }} />);
    expect(screen.getByText(/Aún no tenemos la ubicación de tu domiciliario/)).toBeTruthy();
  });

  it('muestra el estado del trayecto con distancia y tiempo aproximados', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    expect(await screen.findByText('Tu pedido va en camino')).toBeTruthy();
    expect(screen.getByText(/en línea recta · llega a ti en ≈ \d+ min \(aproximado\)/)).toBeTruthy();
  });

  it('un evento en tiempo real mueve el pin y la conexión pasa a «En vivo»', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    expect(screen.getByText('Reconectando…')).toBeTruthy();
    act(() => alEstado('SUBSCRIBED'));
    expect(screen.getByText('En vivo')).toBeTruthy();
    act(() => alEvento({ new: { lat: 6.155, lng: -75.365, updated_at: '2026-12-12T20:00:00Z' } }));
    await waitFor(() => {
      const posiciones = screen.getAllByTestId('marcador').map((m) => m.getAttribute('data-pos'));
      expect(posiciones).toContain('6.155,-75.365');
    });
  });

  it('el mapa sigue al domiciliario; al arrastrar se pausa y «Seguir» lo reanuda', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    act(() => alEvento({ new: { lat: 6.151, lng: -75.37, updated_at: '2026-12-12T20:00:00Z' } }));
    await waitFor(() => expect(mapa.panTo).toHaveBeenCalledWith([6.151, -75.37], expect.any(Object)));
    expect(screen.getByRole('button', { name: 'Seguir al domiciliario' }).getAttribute('aria-pressed')).toBe('true');
    act(() => mapa.eventos.dragstart());
    expect(screen.getByRole('button', { name: 'Seguir al domiciliario' }).getAttribute('aria-pressed')).toBe('false');
    mapa.panTo.mockClear();
    act(() => alEvento({ new: { lat: 6.152, lng: -75.37, updated_at: '2026-12-12T20:00:10Z' } }));
    expect(mapa.panTo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Seguir al domiciliario' }));
    await waitFor(() => expect(mapa.panTo).toHaveBeenCalled());
  });

  it('«Ver todo» ajusta el mapa a todos los puntos', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    mapa.fitBounds.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todo el recorrido' }));
    expect(mapa.fitBounds).toHaveBeenCalled();
  });

  it('pantalla completa: se abre, recalcula el tamaño y se cierra con Escape', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Mapa en pantalla completa' }));
    expect(screen.getByTestId('contenedor-mapa').className).toMatch(/fixed inset-0/);
    expect(document.body.style.overflow).toBe('hidden');
    await waitFor(() => expect(mapa.invalidateSize).toHaveBeenCalled());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('contenedor-mapa').className).not.toMatch(/fixed/);
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('la rueda del ratón solo hace zoom después de tocar el mapa', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    act(() => mapa.eventos.click());
    expect(mapa.scrollWheelZoom.enable).toHaveBeenCalled();
    act(() => mapa.eventos.mouseout());
    expect(mapa.scrollWheelZoom.disable).toHaveBeenCalled();
  });

  it('si el tiempo real se cae, consulta cada 15 s; con la conexión «En vivo» no sondea', async () => {
    vi.useFakeTimers(); // aquí sí se simulan también los temporizadores
    vi.setSystemTime(new Date('2026-12-12T20:00:00Z'));
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    render(<OrderTrackingMap delivery={entrega} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    fila = { lat: 6.16, lng: -75.36, updated_at: '2026-12-12T20:00:05Z' };
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(screen.getAllByTestId('marcador').map((m) => m.getAttribute('data-pos'))).toContain('6.16,-75.36');
    act(() => alEstado('SUBSCRIBED'));
    fila = { lat: 6.17, lng: -75.35, updated_at: '2026-12-12T20:00:20Z' };
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(screen.getAllByTestId('marcador').map((m) => m.getAttribute('data-pos'))).not.toContain('6.17,-75.35');
  });

  it('al desmontar libera el canal', async () => {
    fila = { lat: 6.15, lng: -75.37, updated_at: '2026-12-12T19:59:50Z' };
    const { unmount } = render(<OrderTrackingMap delivery={entrega} />);
    await screen.findByRole('status');
    unmount();
    expect(removeChannel).toHaveBeenCalled();
  });
});
