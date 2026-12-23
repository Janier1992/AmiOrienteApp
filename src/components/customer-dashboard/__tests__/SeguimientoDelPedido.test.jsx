/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';

const alFallarRef = vi.hoisted(() => ({ fn: null }));
vi.mock('../OrderTrackingMap', () => ({ default: () => <div data-testid="leaflet" /> }));
vi.mock('../OrderTrackingMapGoogle', () => ({ default: ({ alFallar }) => { alFallarRef.fn = alFallar; return <div data-testid="google" />; } }));

import SeguimientoDelPedido from '../SeguimientoDelPedido';

afterEach(() => vi.unstubAllEnvs());

describe('SeguimientoDelPedido', () => {
  it('sin Google configurado usa el mapa de siempre (y no carga el de Google)', () => {
    render(<SeguimientoDelPedido delivery={{}} />);
    expect(screen.getByTestId('leaflet')).toBeTruthy();
    expect(screen.queryByTestId('google')).toBeNull();
  });

  it('con proveedor google y llave usa Google; si falla vuelve al mapa de siempre', async () => {
    vi.stubEnv('VITE_MAP_PROVIDER', 'google');
    vi.stubEnv('VITE_GOOGLE_MAPS_KEY', 'llave');
    render(<SeguimientoDelPedido delivery={{}} />);
    expect(await screen.findByTestId('google')).toBeTruthy();
    act(() => alFallarRef.fn());
    await waitFor(() => expect(screen.getByTestId('leaflet')).toBeTruthy());
    expect(screen.queryByTestId('google')).toBeNull();
  });
});
