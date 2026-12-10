import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CheckoutPage from '../CheckoutPage';

vi.mock('react-helmet', () => ({ Helmet: () => null }));

const ctx = vi.hoisted(() => ({
  items: [],
  crearPedido: vi.fn(),
  toast: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
}));

vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({ items: ctx.items }),
  useCartActions: () => ({
    getCartTotal: () => ctx.items.reduce((t, i) => t + i.price * i.quantity, 0),
    clearCart: ctx.clearCart,
    removeFromCart: ctx.removeFromCart,
  }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: ctx.toast }));
vi.mock('@/services/orderService', () => ({ default: { crearPedido: ctx.crearPedido } }));
vi.mock('@/lib/customSupabaseClient', () => {
  const cadena = (valor) => {
    const c = { select: () => c, eq: () => c, in: () => c, single: () => Promise.resolve({ data: valor }), then: (res) => Promise.resolve({ data: [] }).then(res) };
    return c;
  };
  return { supabase: { from: (t) => cadena(t === 'profiles' ? { address: '' } : []) } };
});


const producto = (extra) => ({ id: 'p1', name: 'Bandeja paisa', price: 25000, quantity: 1, store_id: 's1', stores: { name: 'Restaurante Prueba' }, ...extra });
const abrir = () => render(<MemoryRouter><CheckoutPage /></MemoryRouter>);
const botonPedir = () => screen.getByRole('button', { name: /confirmar pedido|realizar pedido|finalizar pedido|pagar|hacer pedido/i });

const posicion = (lat, lng, accuracy = 12) => ({ coords: { latitude: lat, longitude: lng, accuracy } });

beforeEach(() => {
  vi.clearAllMocks();
  ctx.items = [producto()];
  ctx.crearPedido.mockResolvedValue({ id: 'o1', total: 31000 });
  Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } });
});

describe('Checkout · dirección y ubicación', () => {
  it('no deja pedir con una dirección demasiado corta y explica qué falta', async () => {
    abrir();
    fireEvent.change(await screen.findByLabelText('Dirección y Barrio'), { target: { value: 'casa' } });
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Dirección requerida', variant: 'destructive' })));
    expect(ctx.crearPedido).not.toHaveBeenCalled();
  });

  it('«Usar mi ubicación actual» marca el punto y el pedido viaja con latitud, longitud y clave anti-duplicado', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok) => ok(posicion(6.1712345678, -75.3371111)));
    abrir();
    fireEvent.change(await screen.findByLabelText('Dirección y Barrio'), { target: { value: 'Calle 5 #4-20, Barrio Centro' } });
    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación actual/i }));
    expect(await screen.findByText(/Ubicación marcada \(±12 m\)/)).toBeTruthy();
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalledTimes(1));
    const [datos] = ctx.crearPedido.mock.calls[0];
    expect(datos).toMatchObject({ store_id: 's1', delivery_address: 'Calle 5 #4-20, Barrio Centro', delivery_lat: 6.171235, delivery_lng: -75.337111 });
    expect(datos.client_key).toMatch(/:s1:p1x1$/);
  });

  it('si el cliente rechaza el permiso, lo explica y deja pedir solo con la dirección escrita', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok, err) => err({ code: 1 }));
    abrir();
    fireEvent.change(await screen.findByLabelText('Dirección y Barrio'), { target: { value: 'Carrera 30 # 28-10, Marinilla' } });
    fireEvent.click(screen.getByRole('button', { name: /usar mi ubicación actual/i }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Permiso de ubicación denegado' })));
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalled());
    expect(ctx.crearPedido.mock.calls[0][0]).toMatchObject({ delivery_lat: null, delivery_lng: null });
  });

  it('rechaza una ubicación fuera de Colombia', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok) => ok(posicion(40.4, -3.7)));
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: /usar mi ubicación actual/i }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Ubicación fuera de Colombia' })));
    expect(screen.queryByText(/Ubicación marcada/)).toBeNull();
  });

  it('un reintento tras un fallo de red usa la misma clave (el servidor no duplica el pedido)', async () => {
    ctx.crearPedido.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue({ id: 'o1', total: 31000 });
    abrir();
    fireEvent.change(await screen.findByLabelText('Dirección y Barrio'), { target: { value: 'Calle 5 #4-20, Barrio Centro' } });
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(botonPedir().disabled).toBe(false));
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalledTimes(2));
    expect(ctx.crearPedido.mock.calls[1][0].client_key).toBe(ctx.crearPedido.mock.calls[0][0].client_key);
  });

  it('avisa si el servidor recalculó un total distinto del mostrado', async () => {
    ctx.crearPedido.mockResolvedValue({ id: 'o1', total: 33000 }); // 25000 + 2000 + 4000 = 31000 esperado
    abrir();
    fireEvent.change(await screen.findByLabelText('Dirección y Barrio'), { target: { value: 'Calle 5 #4-20, Barrio Centro' } });
    fireEvent.click(botonPedir());
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'El total de Restaurante Prueba cambió' })));
  });

  it('un producto guardado sin datos de tienda no rompe la pantalla', async () => {
    ctx.items = [producto({ stores: undefined })];
    abrir();
    expect(await screen.findByText('Tienda')).toBeTruthy();
  });
});
