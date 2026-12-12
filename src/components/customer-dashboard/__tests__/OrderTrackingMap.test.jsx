/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="mapa">{children}</div>, Marker: () => <div data-testid="marcador" />, Popup: () => null, Polyline: () => null,
}));
vi.mock('@/components/maps/MapTileLayer', () => ({ default: () => null }));
vi.mock('@/lib/maps/leafletIcons', () => ({ deliveryPersonIcon: {} }));
let fila;
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: fila }) }) }) }),
    channel: () => ({ on() { return this; }, subscribe: () => ({}) }), removeChannel: vi.fn(),
  },
}));

import OrderTrackingMap from '../OrderTrackingMap';

const entrega = { delivery_person_id: 'd1', delivery_coords: [6.16, -75.37] };
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-12T20:00:00Z')); });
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
});
