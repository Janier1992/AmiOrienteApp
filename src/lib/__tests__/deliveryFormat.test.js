import { describe, it, expect } from 'vitest';
import { formatearEntregaActual, formatearHistorial } from '../deliveryFormat';

const entrega = {
  id: 'd1', order_id: 'p1', delivery_person_id: 'u1', status: 'Asignado',
  pickup_address: 'Cra 30 #28-45', delivery_address: 'Cra 31 #27-10', created_at: '2026-12-04T10:00:00Z',
  orders: { id: 'p1', total: 80000, status: 'En curso', stores: { name: 'La Brasa' } },
};

describe('formatearEntregaActual', () => {
  it('sin entrega devuelve lista vacía', () => {
    expect(formatearEntregaActual(null)).toEqual([]);
    expect(formatearEntregaActual({ id: 'd1' })).toEqual([]);
  });
  it('deja la entrega como OBJETO en order.deliveries (las pantallas leen order.deliveries.pickup_address)', () => {
    const [pedido] = formatearEntregaActual(entrega);
    expect(Array.isArray(pedido.deliveries)).toBe(false);
    expect(pedido.deliveries.pickup_address).toBe('Cra 30 #28-45');
    expect(pedido.deliveries.delivery_address).toBe('Cra 31 #27-10');
    expect(pedido.id).toBe('p1');
    expect(pedido.deliveries.orders).toBeUndefined();
  });
});

describe('formatearHistorial', () => {
  const fila = {
    id: 'd9', order_id: 'p9', status: 'Entregado', created_at: '2026-12-03T09:00:00Z', delivered_at: '2026-12-03T09:40:00Z',
    orders: { total: 80000, delivery_fee: 4000, delivery_address: 'Cra 31', stores: { name: 'La Brasa' } },
    delivery_payouts: { amount: 2800, status: 'pending', paid_at: null },
  };
  it('conserva id del pedido, fechas y la liquidación (de ahí salen las ganancias)', () => {
    const [p] = formatearHistorial([fila]);
    expect(p.id).toBe('p9');
    expect(p.delivered_at).toBe('2026-12-03T09:40:00Z');
    expect(p.delivery_payouts.amount).toBe(2800);
    expect(p.total).toBe(80000);
  });
  it('tolera null o vacío', () => {
    expect(formatearHistorial(null)).toEqual([]);
    expect(formatearHistorial([])).toEqual([]);
  });
});
