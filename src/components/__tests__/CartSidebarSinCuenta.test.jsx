import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CartSidebar from '../CartSidebar';

const ctx = vi.hoisted(() => ({ navigate: vi.fn(), toast: vi.fn(), user: null }));

vi.mock('react-router-dom', () => ({ useNavigate: () => ctx.navigate }));
vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => ({ children, ...p }) => <div {...Object.fromEntries(Object.entries(p).filter(([k]) => !['initial', 'animate', 'exit', 'transition'].includes(k)))}>{children}</div> }),
  AnimatePresence: ({ children }) => <>{children}</>,
}));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: ctx.user }) }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({
    items: [{ id: 'p1', name: 'Bandeja', price: 25000, quantity: 1, image_url: null }],
    getCartTotal: () => 25000,
    getCartItemCount: () => 1,
  }),
  useCartActions: () => ({ removeFromCart: vi.fn(), updateQuantity: vi.fn(), clearCart: vi.fn() }),
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: ctx.toast }));

beforeEach(() => { vi.clearAllMocks(); ctx.user = null; });

describe('Carrito · completar la compra', () => {
  it('sin cuenta, lleva al REGISTRO y recuerda que debe volver al pago', () => {
    render(<CartSidebar isOpen onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /pagar|finalizar|checkout|continuar|realizar|proceder/i }));
    expect(ctx.navigate).toHaveBeenCalledWith('/cliente/registro?redirect=/checkout');
    expect(ctx.toast).toHaveBeenCalled();
  });

  it('con sesión, sigue directo al pago', () => {
    ctx.user = { id: 'u1' };
    render(<CartSidebar isOpen onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /pagar|finalizar|checkout|continuar|realizar|proceder/i }));
    expect(ctx.navigate).toHaveBeenCalledWith('/checkout');
  });
});
