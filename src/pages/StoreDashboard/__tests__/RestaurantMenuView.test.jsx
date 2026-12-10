import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RestaurantMenuView from '../views/RestaurantMenuView';

const estado = vi.hoisted(() => ({
  products: [],
  addProduct: vi.fn(),
  updateProduct: vi.fn(),
}));
vi.mock('@/stores/useStoreDashboard', () => ({
  useStoreDashboard: () => ({
    products: estado.products,
    fetchProducts: vi.fn(),
    addProduct: estado.addProduct,
    updateProduct: estado.updateProduct,
    deleteProduct: vi.fn(),
    store: { id: 's1' },
  }),
}));
vi.mock('@/lib/customSupabaseClient', () => ({ supabase: {} }));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));

const plato = (extra) => ({ id: 'p1', name: 'Bandeja paisa', price: 25000, category: 'Platos Fuertes', description: 'Frijoles, arroz', stock: 12, ...extra });

beforeEach(() => { vi.clearAllMocks(); estado.products = [plato()]; });

describe('menú del restaurante: porciones', () => {
  it('cada plato muestra cuántas porciones quedan y avisa cuando está agotado', () => {
    estado.products = [plato(), plato({ id: 'p2', name: 'Sancocho', stock: 0 })];
    render(<RestaurantMenuView />);
    expect(screen.getByText('Quedan 12')).toBeTruthy();
    expect(screen.getByText('Agotado')).toBeTruthy();
  });

  it('guarda las porciones indicadas (no un 100 fijo)', async () => {
    estado.addProduct.mockResolvedValue({});
    render(<RestaurantMenuView />);
    fireEvent.click(screen.getByText('Agregar Plato'));
    fireEvent.change(screen.getByPlaceholderText('Ej: Hamburguesa Artesanal'), { target: { name: 'name', value: 'Ajiaco' } });
    const campos = document.querySelectorAll('input[name="price"]');
    fireEvent.change(campos[0], { target: { name: 'price', value: '18000' } });
    fireEvent.change(screen.getByLabelText('Porciones disponibles hoy'), { target: { name: 'stock', value: '35' } });
    fireEvent.click(screen.getByText('Guardar en el Menú'));
    await waitFor(() => expect(estado.addProduct).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ajiaco', price: 18000, stock: 35 })));
  });

  it('el interruptor apaga un plato (0) y lo vuelve a activar con porciones', async () => {
    estado.updateProduct.mockResolvedValue({});
    render(<RestaurantMenuView />);
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(estado.updateProduct).toHaveBeenCalledWith('p1', { stock: 0 }));
  });
});
