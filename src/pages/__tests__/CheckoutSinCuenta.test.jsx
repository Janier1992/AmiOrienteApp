import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CheckoutPage from '../CheckoutPage';

const ctx = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('react-router-dom', async () => ({ ...(await vi.importActual('react-router-dom')), useNavigate: () => ctx.navigate }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({ items: [{ id: 'p1', name: 'Bandeja', price: 25000, quantity: 1, store_id: 's1', stores: { name: 'R' } }] }),
  useCartActions: () => ({ getCartTotal: () => 25000, clearCart: vi.fn(), removeFromCart: vi.fn() }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/services/orderService', () => ({ default: { crearPedido: vi.fn() } }));
vi.mock('@/lib/customSupabaseClient', () => {
  const cadena = () => {
    const c = { select: () => c, eq: () => c, in: () => c, single: () => Promise.resolve({ data: {} }), then: (res) => Promise.resolve({ data: [] }).then(res) };
    return c;
  };
  return { supabase: { from: () => cadena() } };
});

describe('Checkout sin cuenta', () => {
  it('manda a registrarse y conserva el regreso al pago', () => {
    render(<MemoryRouter><CheckoutPage /></MemoryRouter>);
    expect(ctx.navigate).toHaveBeenCalledWith('/cliente/registro?redirect=/checkout');
  });
});
