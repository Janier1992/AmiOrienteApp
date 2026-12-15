/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { single } = vi.hoisted(() => ({ single: vi.fn() }));
vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('framer-motion', () => {
  const Div = ({ children, initial, animate, transition, ...p }) => <div {...p}>{children}</div>;
  return { motion: { div: Div } };
});
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ single }) }) }) },
}));

import OrderConfirmationPage from '../OrderConfirmationPage';

const montar = (consulta = '?order_id=a3f9c2d1-1111-4111-8111-000000000001') =>
  render(<MemoryRouter initialEntries={[`/confirmacion-pedido${consulta}`]}><OrderConfirmationPage /></MemoryRouter>);

const pedido = {
  id: 'a3f9c2d1-1111-4111-8111-000000000001', status: 'Pendiente de pago en efectivo',
  stores: { name: 'Restaurante La Brasa' },
  subtotal: 74000, service_fee: 2000, delivery_fee: 4000, tax_amount: 0, discount_amount: 0, total: 80000,
};

beforeEach(() => { vi.clearAllMocks(); });

describe('confirmación del pedido', () => {
  it('muestra el número corto, la tienda, el estado y los totales con formato colombiano', async () => {
    single.mockResolvedValue({ data: pedido, error: null });
    montar();
    expect(await screen.findByText('#a3f9c2d1', { exact: false })).toBeTruthy();
    expect(screen.getByText('Restaurante La Brasa')).toBeTruthy();
    expect(screen.getByText('Pendiente de pago en efectivo')).toBeTruthy();
    expect(screen.getByText('$74.000')).toBeTruthy();
    expect(screen.getByText('$80.000')).toBeTruthy();
    expect(screen.queryByText(/Impuestos/)).toBeNull();
    expect(screen.queryByText(/Descuento/)).toBeNull();
  });

  it('muestra impuestos y descuento (con su código) solo cuando existen', async () => {
    single.mockResolvedValue({ data: { ...pedido, tax_amount: 5000, discount_amount: 7000, discount_code: 'AMI10' }, error: null });
    montar();
    expect(await screen.findByText('Impuestos')).toBeTruthy();
    expect(screen.getByText('Descuento (AMI10)')).toBeTruthy();
    expect(screen.getByText('-$7.000')).toBeTruthy();
  });

  it('mientras carga lo dice, y deja siempre dos salidas: Mis pedidos y Seguir comprando', async () => {
    let terminar;
    single.mockReturnValue(new Promise((r) => { terminar = r; }));
    montar();
    expect(screen.getByText('Cargando detalles del pedido...')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ir a mis pedidos/i }).getAttribute('href')).toBe('/cliente/dashboard');
    expect(screen.getByRole('link', { name: /seguir comprando/i }).getAttribute('href')).toBe('/productos');
    terminar({ data: pedido, error: null });
    await waitFor(() => expect(screen.queryByText('Cargando detalles del pedido...')).toBeNull());
  });

  it('si no se pueden cargar los detalles, lo avisa sin romper la pantalla', async () => {
    single.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const espiar = vi.spyOn(console, 'error').mockImplementation(() => {});
    montar();
    expect(await screen.findByText('No se pudieron cargar los detalles del pedido.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ir a mis pedidos/i })).toBeTruthy();
    espiar.mockRestore();
  });

  it('sin número de pedido en la dirección no consulta nada y avisa', async () => {
    montar('');
    expect(await screen.findByText('No se pudieron cargar los detalles del pedido.')).toBeTruthy();
    expect(single).not.toHaveBeenCalled();
  });
});
