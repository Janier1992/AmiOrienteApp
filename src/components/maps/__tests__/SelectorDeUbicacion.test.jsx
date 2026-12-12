/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="mapa">{children}</div>,
  Marker: () => <div data-testid="marcador" />,
  useMap: () => ({ setView: vi.fn(), getZoom: () => 12 }),
  useMapEvents: () => null,
}));
vi.mock('@/components/maps/MapTileLayer', () => ({ default: () => null }));
vi.mock('@/lib/maps/leafletIcons', () => ({ customerIcon: {} }));
vi.mock('@/lib/maps/geocoder', () => ({
  buscarDireccion: vi.fn(),
  direccionDesdeCoordenadas: vi.fn().mockResolvedValue({ direccion: 'Carrera 30 28-45', ciudad: 'Marinilla, Antioquia' }),
}));

import SelectorDeUbicacion from '../SelectorDeUbicacion';
import { buscarDireccion } from '@/lib/maps/geocoder';

const gps = (resultado) => {
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (ok, error) => (resultado.error ? error(resultado.error) : ok({ coords: resultado })) },
  });
};

beforeEach(() => vi.clearAllMocks());

describe('SelectorDeUbicacion', () => {
  it('«Usar mi ubicación» entrega el punto real con la dirección y el municipio de ese punto', async () => {
    gps({ latitude: 6.1555, longitude: -75.3733, accuracy: 12 });
    const alCambiar = vi.fn();
    render(<SelectorDeUbicacion value={null} onChange={alCambiar} />);
    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación actual/i }));
    await waitFor(() => expect(alCambiar).toHaveBeenLastCalledWith({ lat: 6.1555, lng: -75.3733, direccion: 'Carrera 30 28-45', ciudad: 'Marinilla, Antioquia', precision: 12 }));
  });

  it('rechaza una ubicación fuera de Colombia', async () => {
    gps({ latitude: 40.4, longitude: -3.7, accuracy: 5 });
    const alCambiar = vi.fn();
    render(<SelectorDeUbicacion value={null} onChange={alCambiar} />);
    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación actual/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/fuera de Colombia/);
    expect(alCambiar).not.toHaveBeenCalled();
  });

  it('si el permiso se niega, lo explica sin romper', async () => {
    gps({ error: { code: 1 } });
    render(<SelectorDeUbicacion value={null} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación actual/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Permiso de ubicación denegado/);
  });

  it('buscar la dirección escrita muestra resultados y elegir uno marca el punto', async () => {
    buscarDireccion.mockResolvedValue([{ direccion: 'Vereda Las Mercedes, Rionegro', lat: 6.2, lng: -75.4 }]);
    const alCambiar = vi.fn();
    render(<SelectorDeUbicacion value={null} onChange={alCambiar} textoDeBusqueda="Vereda Las Mercedes Rionegro" />);
    fireEvent.click(screen.getByRole('button', { name: /buscar en el mapa/i }));
    fireEvent.click(await screen.findByText('Vereda Las Mercedes, Rionegro'));
    await waitFor(() => expect(alCambiar).toHaveBeenCalledWith(expect.objectContaining({ lat: 6.2, lng: -75.4 })));
  });

  it('con un punto marcado muestra el marcador y ofrece actualizarlo', () => {
    render(<SelectorDeUbicacion value={{ lat: 6.15, lng: -75.37 }} onChange={vi.fn()} />);
    expect(screen.getByTestId('marcador')).toBeTruthy();
    expect(screen.getByRole('button', { name: /actualizar con mi ubicación/i })).toBeTruthy();
  });
});
