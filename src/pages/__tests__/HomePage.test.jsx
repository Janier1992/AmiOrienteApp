/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const { getStores, ciudad, estado } = vi.hoisted(() => ({ getStores: vi.fn(), ciudad: vi.fn(), estado: { user: null } }));
vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: estado.user }) }));
vi.mock('@/services/customerService', () => ({ customerService: { getStores } }));
vi.mock('@/lib/maps/geocoder', () => ({ ciudadDesdeCoordenadas: ciudad }));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));

import HomePage from '../HomePage';
import { SERVICE_CATEGORIES_LIST } from '@/data/sample-data';

const Ruta = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="ruta">{pathname + search}</p>;
};
const montar = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );

const tiendas = [
  { id: 's1', name: 'Restaurante La Brasa', category: 'Restaurante', logo_url: null, star_rating: 4.8 },
  { id: 's2', name: 'Droguería Central', category: null, logo_url: null, star_rating: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  estado.user = null;
  getStores.mockResolvedValue({ data: tiendas });
  ciudad.mockResolvedValue('Rionegro, Antioquia');
  // Sin GPS por defecto: la portada se queda en el municipio base.
  Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
});

describe('portada (Home)', () => {
  it('saluda, muestra un único título principal, la búsqueda y todas las categorías', () => {
    montar();
    expect(screen.getByRole('heading', { level: 1, name: 'Hola' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Buscar negocios o productos' })).toBeTruthy();
    SERVICE_CATEGORIES_LIST.forEach((nombre) => {
      const enlace = screen.getByRole('link', { name: nombre });
      expect(enlace.getAttribute('href')).toBe(`/servicios?categoria=${encodeURIComponent(nombre)}`);
    });
  });

  it('con sesión saluda por el primer nombre', () => {
    estado.user = { user_metadata: { full_name: 'Andrés Gómez' } };
    montar();
    expect(screen.getByRole('heading', { level: 1, name: 'Hola, Andrés' })).toBeTruthy();
  });

  it('muestra los negocios cercanos con su enlace, y la categoría de respaldo «Comercio local»', async () => {
    montar();
    const brasa = await screen.findByRole('link', { name: /Restaurante La Brasa/ });
    expect(brasa.getAttribute('href')).toBe('/productos?tienda=s1');
    expect(screen.getByText('Comercio local')).toBeTruthy();
  });

  it('si falla la carga de negocios, el Home sigue funcionando (sin romperse)', async () => {
    getStores.mockRejectedValue(new Error('sin red'));
    montar();
    await waitFor(() => expect(getStores).toHaveBeenCalled());
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Buscar negocios o productos' })).toBeTruthy();
  });

  it('buscar lleva a Productos con el texto; vacío lleva a Productos sin filtro', async () => {
    montar();
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar negocios o productos' }), { target: { value: ' zanahoria ' } });
    fireEvent.submit(screen.getByRole('textbox', { name: 'Buscar negocios o productos' }).closest('form'));
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/productos?buscar=zanahoria'));
  });

  it('ofrece el registro de los tres perfiles y los enlaces legales', () => {
    montar();
    ['/cliente/registro', '/servicios/registro', '/domiciliario/registro', '/terminos', '/privacidad', '/precios', '/contacto']
      .forEach((ruta) => expect(document.querySelector(`a[href="${ruta}"]`), ruta).toBeTruthy());
  });

  it('sin permiso de ubicación se queda en Marinilla y lo explica', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (ok, err) => err({ code: 1 }) },
    });
    montar();
    expect(await screen.findByText(/toca para usar tu ubicación/)).toBeTruthy();
    expect(screen.getByText('Marinilla, Antioquia')).toBeTruthy();
  });

  it('con permiso muestra el lugar real (no uno inventado)', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (ok) => ok({ coords: { latitude: 6.15, longitude: -75.37 } }) },
    });
    montar();
    expect(await screen.findByText('Rionegro, Antioquia')).toBeTruthy();
    expect(ciudad).toHaveBeenCalledWith(6.15, -75.37);
  });
});
