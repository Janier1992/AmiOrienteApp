/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, center }) => <div data-testid="mapa" data-center={JSON.stringify(center)}>{children}</div>,
  Marker: () => <div data-testid="marcador" />, Popup: () => null, useMap: () => ({ fitBounds: vi.fn() }),
}));
vi.mock('@/components/maps/MapTileLayer', () => ({ default: () => null }));
let miPosicion = null;
vi.mock('@/hooks/use-mi-posicion', () => ({ useMiPosicion: () => miPosicion }));
vi.mock('@/lib/maps/leafletIcons', () => ({ storeIcon: {}, customerIcon: {}, deliveryPersonIcon: {} }));

import DeliveryMap from '../DeliveryMap';

describe('DeliveryMap', () => {
  beforeEach(() => { miPosicion = null; });
  it('sin ningún punto real NO dibuja un mapa con un lugar inventado', () => {
    render(<DeliveryMap delivery={{ pickup_coords: null, delivery_coords: [null, null] }} />);
    expect(screen.queryByTestId('mapa')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/no trae el punto exacto/);
  });
  it('con puntos reales centra en el negocio y marca los dos lugares', () => {
    render(<DeliveryMap delivery={{ pickup_coords: [6.1503, -75.3737], delivery_coords: [6.16, -75.37] }} />);
    expect(screen.getByTestId('mapa').getAttribute('data-center')).toBe('[6.1503,-75.3737]');
    expect(screen.getAllByTestId('marcador')).toHaveLength(2);
  });
  it('si solo hay punto de entrega, centra ahí', () => {
    render(<DeliveryMap delivery={{ delivery_coords: [6.16, -75.37] }} />);
    expect(screen.getByTestId('mapa').getAttribute('data-center')).toBe('[6.16,-75.37]');
  });

  it('muestra TU posición en vivo (GPS) además del negocio y el cliente', () => {
    miPosicion = { lat: 6.155, lng: -75.372, precision: 8 };
    render(<DeliveryMap delivery={{ pickup_coords: [6.1503, -75.3737], delivery_coords: [6.16, -75.37] }} />);
    expect(screen.getAllByTestId('marcador')).toHaveLength(3);
  });
});
