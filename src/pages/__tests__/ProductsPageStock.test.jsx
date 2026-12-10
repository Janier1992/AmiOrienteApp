import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProductsPage from '../ProductsPage';

vi.mock('react-helmet', () => ({ Helmet: () => null }));

const datos = vi.hoisted(() => ({
  productos: [],
  addToCart: vi.fn(),
}));
vi.mock('@/lib/customSupabaseClient', () => {
  const cadena = (resultado) => {
    const c = {
      select: () => c, eq: () => c, in: () => c, single: () => Promise.resolve(resultado()),
      order: () => Promise.resolve(resultado()),
      then: (res) => Promise.resolve(resultado()).then(res),
    };
    return c;
  };
  return {
    supabase: {
      from: (tabla) => cadena(() => (tabla === 'products' ? { data: datos.productos, error: null } : { data: [], error: null })),
    },
  };
});
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/use-toast', () => ({ toast }));
vi.mock('@/components/CartSidebar', () => ({ default: () => null }));
vi.mock('@/components/shared/WishlistButton', () => ({ default: () => null }));
vi.mock('@/contexts/CartContext', () => ({
  useCartStore: (selector) => selector({ getCartItemCount: () => 0 }),
  useCartActions: () => ({ addToCart: datos.addToCart }),
}));

const producto = (extra) => ({ id: 'p', name: 'Bandeja paisa', price: 25000, store_id: 's1', stock: 10, ...extra });
const abrir = () => render(<MemoryRouter><ProductsPage /></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); datos.addToCart.mockReturnValue(true); });

describe('productos: existencias a la vista del cliente', () => {
  it('un producto agotado se marca y no se puede añadir al carrito', async () => {
    datos.productos = [producto({ id: 'a', stock: 0 })];
    abrir();
    const boton = await screen.findByRole('button', { name: 'Agotado' });
    expect(boton.disabled).toBe(true);
    fireEvent.click(boton);
    expect(datos.addToCart).not.toHaveBeenCalled();
  });

  it('avisa cuando quedan pocas unidades y deja añadir', async () => {
    datos.productos = [producto({ id: 'b', stock: 3 })];
    abrir();
    expect(await screen.findByText('¡Quedan solo 3!')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Añadir al Carrito/ }));
    expect(datos.addToCart).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: '¡Agregado al carrito!' }));
  });

  it('si el carrito ya tiene todo lo disponible, lo dice en vez de confirmar', async () => {
    datos.addToCart.mockReturnValue(false);
    datos.productos = [producto({ id: 'c', stock: 2 })];
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: /Añadir al Carrito/ }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No hay más unidades', variant: 'destructive' }));
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: '¡Agregado al carrito!' }));
  });
});
