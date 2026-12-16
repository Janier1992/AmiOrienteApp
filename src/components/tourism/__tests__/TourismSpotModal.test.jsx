/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="mapa">{children}</div>,
  Marker: () => null,
  Popup: ({ children }) => <span>{children}</span>,
}));
vi.mock('@/components/maps/MapTileLayer', () => ({ default: () => null }));
vi.mock('../HotelBookingForm', () => ({ default: () => null }));

import TourismSpotModal from '../TourismSpotModal';

const lugar = (extra = {}) => ({
  id: '1', name: 'Capilla de Jesús Nazareno', description: 'Patrimonio Nacional · Construida entre 1752 y 1760.',
  address: 'Cra. 29 # 31-2, Marinilla', category_name: 'Sitios de Interés', image_urls: [], latitude: null, longitude: null, ...extra,
});

describe('TourismSpotModal: ubicación', () => {
  it('sin coordenadas no dibuja el mapa (no hay punto inventado) y ofrece abrir Google Maps', () => {
    render(<TourismSpotModal spot={lugar()} isOpen onClose={() => {}} />);
    expect(screen.queryByTestId('mapa')).toBeNull();
    expect(screen.getByText(/Cra\. 29 # 31-2, Marinilla\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ver ubicación en Google Maps/ })).toBeTruthy();
  });

  it('con coordenadas reales sí muestra el mapa', () => {
    render(<TourismSpotModal spot={lugar({ latitude: '6.1736', longitude: '-75.3358' })} isOpen onClose={() => {}} />);
    expect(screen.getByTestId('mapa')).toBeTruthy();
  });

  it('el botón busca por nombre y dirección cuando no hay coordenadas', () => {
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<TourismSpotModal spot={lugar()} isOpen onClose={() => {}} />);
    screen.getByRole('button', { name: /Ver ubicación en Google Maps/ }).click();
    const url = abrir.mock.calls[0][0];
    expect(url).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    expect(decodeURIComponent(url)).toContain('Capilla de Jesús Nazareno');
    abrir.mockRestore();
  });
});
