import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CheckoutPage from '../CheckoutPage';
import { iniciarPagoEnLinea } from '@/lib/pagosEnLinea';

vi.mock('react-helmet', () => ({ Helmet: () => null }));

const ctx = vi.hoisted(() => ({ items: [], crearPedido: vi.fn(), toast: vi.fn(), clearCart: vi.fn(), removeFromCart: vi.fn(), navigate: vi.fn() }));

vi.mock('react-router-dom', async () => ({ ...(await vi.importActual('react-router-dom')), useNavigate: () => ctx.navigate }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({ items: ctx.items }),
  useCartActions: () => ({ getCartTotal: () => ctx.items.reduce((t, i) => t + i.price * i.quantity, 0), clearCart: ctx.clearCart, removeFromCart: ctx.removeFromCart }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: ctx.toast }));
vi.mock('@/services/orderService', () => ({ default: { crearPedido: ctx.crearPedido } }));
vi.mock('@/lib/pagosEnLinea', () => ({ iniciarPagoEnLinea: vi.fn() }));
vi.mock('@/lib/customSupabaseClient', () => {
  const cadena = (valor) => {
    const c = { select: () => c, eq: () => c, in: () => c, single: () => Promise.resolve({ data: valor }), then: (res) => Promise.resolve({ data: [] }).then(res) };
    return c;
  };
  return { supabase: { from: (t) => cadena(t === 'profiles' ? { address: '' } : []) } };
});

const producto = (extra) => ({ id: 'p1', name: 'Bandeja paisa', price: 25000, quantity: 1, store_id: 's1', stores: { name: 'Restaurante Prueba' }, ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  ctx.items = [producto()];
  ctx.crearPedido.mockResolvedValue({ id: 'o1', total: 31000 });
  Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } });
});

const abrir = () => render(<MemoryRouter><CheckoutPage /></MemoryRouter>);
const escribirDireccion = () => fireEvent.change(screen.getByPlaceholderText(/calle|dirección|carrera/i), { target: { value: 'Calle 10 # 20-30, Marinilla' } });

describe('Checkout · método de pago', () => {
  it('ofrece efectivo (por defecto) y pago en línea', () => {
    abrir();
    expect(screen.getByRole('radio', { name: /efectivo al recibir/i }).checked).toBe(true);
    expect(screen.getByRole('radio', { name: /pago en línea/i }).disabled).toBe(false);
    expect(screen.getByRole('button', { name: /confirmar pedido/i })).toBeTruthy();
  });

  it('con productos de varios negocios solo se ofrece efectivo', () => {
    ctx.items = [producto(), producto({ id: 'p2', store_id: 's2', stores: { name: 'Otra tienda' } })];
    abrir();
    expect(screen.getByRole('radio', { name: /pago en línea/i }).disabled).toBe(true);
  });

  it('en efectivo el pedido se crea con payment_method «efectivo» y no se llama a Wompi', async () => {
    abrir();
    escribirDireccion();
    fireEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }));
    await waitFor(() => expect(ctx.crearPedido).toHaveBeenCalled());
    expect(ctx.crearPedido.mock.calls[0][0].payment_method).toBe('efectivo');
    expect(iniciarPagoEnLinea).not.toHaveBeenCalled();
  });

  it('en línea crea el pedido con «wompi» y pide el checkout de Wompi para ese pedido', async () => {
    iniciarPagoEnLinea.mockResolvedValue('about:blank#wompi');
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: /pago en línea/i }));
    escribirDireccion();
    fireEvent.click(screen.getByRole('button', { name: /pagar en línea/i }));
    await waitFor(() => expect(iniciarPagoEnLinea).toHaveBeenCalledWith('o1'));
    expect(ctx.crearPedido.mock.calls[0][0].payment_method).toBe('wompi');
  });

  it('si no se puede abrir Wompi, el pedido queda esperando el pago y se avisa', async () => {
    iniciarPagoEnLinea.mockRejectedValue(new Error('El pago en línea no está configurado.'));
    abrir();
    fireEvent.click(screen.getByRole('radio', { name: /pago en línea/i }));
    escribirDireccion();
    fireEvent.click(screen.getByRole('button', { name: /pagar en línea/i }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No pudimos abrir el pago en línea' })));
    expect(ctx.navigate).toHaveBeenCalledWith('/cliente/dashboard?tab=pedidos');
  });
});
