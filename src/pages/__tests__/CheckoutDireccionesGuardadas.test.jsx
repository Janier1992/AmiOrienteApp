/* eslint-disable import/first -- los mocks de vitest van antes de importar la página */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-helmet', () => ({ Helmet: () => null }));
const ctx = vi.hoisted(() => ({ items: [], crearPedido: vi.fn(), toast: vi.fn(), auth: { user: { id: 'u1' } } }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ctx.auth }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({ items: ctx.items }),
  useCartActions: () => ({ getCartTotal: () => 25000, clearCart: vi.fn(), removeFromCart: vi.fn() }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: ctx.toast }));
vi.mock('@/services/orderService', () => ({ default: { crearPedido: ctx.crearPedido } }));
vi.mock('@/components/maps/SelectorDeUbicacion', () => ({ default: () => <div data-testid="selector" /> }));
const guardadas = [
  { id: 'a1', name: 'Casa', address_line: 'Carrera 30 28-45', city: 'Marinilla, Antioquia', is_default: true, lat: 6.1555, lng: -75.3733 },
  { id: 'a2', name: 'Finca', address_line: 'Vereda Las Mercedes', city: 'Rionegro', is_default: false, lat: null, lng: null },
];
vi.mock('@/lib/customSupabaseClient', () => {
  const cadena = (valor, lista) => {
    const c = { select: () => c, eq: () => c, in: () => c, order: () => Promise.resolve({ data: lista }), single: () => Promise.resolve({ data: valor }), then: (res) => Promise.resolve({ data: [] }).then(res) };
    return c;
  };
  return { supabase: { from: (t) => (t === 'user_addresses' ? cadena(null, guardadas) : cadena(t === 'profiles' ? { address: 'Dirección vieja del perfil' } : [], [])) } };
});

import CheckoutPage from '../CheckoutPage';

beforeEach(() => {
  vi.clearAllMocks();
  ctx.items = [{ id: 'p1', name: 'Bandeja', price: 25000, quantity: 1, store_id: 's1', stores: { name: 'Restaurante' } }];
  ctx.crearPedido.mockResolvedValue({ id: 'o1', total: 31000 });
  Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } });
});

const abrir = () => render(<MemoryRouter><CheckoutPage /></MemoryRouter>);

describe('Checkout con direcciones guardadas', () => {
  it('propone la dirección predeterminada con su punto real (no la del perfil) y viaja con las coordenadas', async () => {
    abrir();
    await waitFor(() => expect(screen.getByLabelText('Dirección y Barrio').value).toBe('Carrera 30 28-45, Marinilla, Antioquia'));
    fireEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalled());
    expect(ctx.crearPedido.mock.calls[0][0]).toMatchObject({ delivery_lat: 6.1555, delivery_lng: -75.3733 });
  });

  it('la dirección se puede cambiar por otra guardada; una sin punto pide marcarlo', async () => {
    abrir();
    const lista = await screen.findByLabelText('Mis direcciones');
    fireEvent.change(lista, { target: { value: 'a2' } });
    expect(screen.getByLabelText('Dirección y Barrio').value).toBe('Vereda Las Mercedes, Rionegro');
    expect(screen.queryByText(/Ubicación marcada/)).toBeNull();
  });

  it('«Ajustar el punto en el mapa» abre el selector', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: /ajustar el punto en el mapa/i }));
    expect(screen.getByTestId('selector')).toBeTruthy();
  });
});
