import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AvailableOrdersTab from '../AvailableOrdersTab';

const pedido = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001', created_at: '2026-12-01T10:00:00Z',
  stores: { id: 's1', name: 'Restaurante Prueba', address: 'Calle 2 # 3-4' },
  zone_name: 'Centro', delivery_fee: 5000, driver_earning: 3500, pay_cash: true,
};

describe('AvailableOrdersTab · solo lo necesario antes de aceptar', () => {
  it('muestra tienda, zona, domicilio y ganancia, y avisa que el resto llega al aceptar', () => {
    render(<AvailableOrdersTab isConnected orders={[pedido]} onAcceptOrder={() => {}} />);
    expect(screen.getByText('Restaurante Prueba')).toBeTruthy();
    expect(screen.getByText('Calle 2 # 3-4')).toBeTruthy();
    expect(screen.getByText('Centro')).toBeTruthy();
    expect(screen.getByText('$5,000', { exact: false })).toBeTruthy();
    expect(screen.getByText(/Ganas \$3,500/)).toBeTruthy();
    expect(screen.getByText('Cobrar en efectivo')).toBeTruthy();
    expect(screen.getByText(/dirección y los datos del cliente los ves al aceptar/)).toBeTruthy();
  });

  it('no hay botón «Ver Detalles» ni datos del cliente', () => {
    render(<AvailableOrdersTab isConnected orders={[pedido]} onAcceptOrder={() => {}} />);
    expect(screen.queryByText(/Ver Detalles/)).toBeNull();
    expect(screen.queryByText(/Cliente:/)).toBeNull();
  });

  it('aceptar llama con el id del pedido y exige estar conectado', () => {
    const onAccept = vi.fn();
    const { rerender } = render(<AvailableOrdersTab isConnected orders={[pedido]} onAcceptOrder={onAccept} />);
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar Pedido' }));
    expect(onAccept).toHaveBeenCalledWith(pedido.id);
    rerender(<AvailableOrdersTab isConnected={false} orders={[pedido]} onAcceptOrder={onAccept} />);
    expect(screen.getByRole('button', { name: 'Aceptar Pedido' }).disabled).toBe(true);
  });

  it('sin pedidos muestra el estado vacío', () => {
    render(<AvailableOrdersTab isConnected orders={[]} onAcceptOrder={() => {}} />);
    expect(screen.getByText(/No hay pedidos disponibles/)).toBeTruthy();
  });
});
