import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatearEntregaActual, formatearHistorial } from '@/lib/deliveryFormat';
import InProgressOrdersTab from '../InProgressOrdersTab';
import HistoryOrdersTab from '../HistoryOrdersTab';
import EarningsTab from '../EarningsTab';

vi.mock('@/components/delivery-dashboard/DeliveryMap', () => ({ default: () => null }));
vi.mock('@/components/shared/OrderChat', () => ({ default: () => null }));
vi.mock('@/services/chatService', () => ({ chatService: { obtenerMensajes: vi.fn(), urlDeFoto: vi.fn() } }));
vi.mock('@/services/deliveryService', () => ({ deliveryService: { obtenerContactoDelCliente: vi.fn().mockResolvedValue('3000000000') } }));
vi.mock('recharts', () => {
  const Nada = () => null;
  return { BarChart: Nada, Bar: Nada, XAxis: Nada, YAxis: Nada, CartesianGrid: Nada, Tooltip: Nada, ResponsiveContainer: ({ children }) => children };
});


const filaActual = {
  id: 'd1', order_id: 'p1', delivery_person_id: 'u1', status: 'Asignado',
  pickup_address: 'Cra 30 #28-45, Marinilla', delivery_address: 'Cra 31 #27-10, Marinilla',
  orders: { id: 'c58d03fa-0000', total: 80000, status: 'En curso', stores: { name: 'La Brasa' } },
};
const filaHistorial = (i, estado) => ({
  id: `d${i}`, order_id: `a3f9c2d${i}-0000`, status: 'Entregado', created_at: '2026-12-03T09:00:00Z', delivered_at: new Date().toISOString(),
  orders: { total: 80000, delivery_fee: 4000, delivery_address: 'Cra 31', stores: { name: 'La Brasa' } },
  delivery_payouts: { amount: 2800, status: estado },
});

describe('Pantallas del domiciliario con los datos tal como llegan del servicio', () => {
  it('«En curso» muestra las direcciones de recogida y de entrega (antes salía «N/A»)', () => {
    render(<InProgressOrdersTab orders={formatearEntregaActual(filaActual)} onCompleteOrder={() => {}} />);
    expect(screen.getByText('Cra 30 #28-45, Marinilla')).toBeTruthy();
    expect(screen.getByText('Cra 31 #27-10, Marinilla')).toBeTruthy();
    expect(screen.queryByText('N/A')).toBeNull();
  });
  it('«Historial» no falla y muestra el número del pedido', () => {
    render(<HistoryOrdersTab orders={formatearHistorial([filaHistorial(1, 'paid')])} />);
    expect(screen.getByText(/Pedido #a3f9c2d1/)).toBeTruthy();
  });
  it('«Ganancias» suma las liquidaciones (antes siempre salía en $0)', () => {
    render(<EarningsTab history={formatearHistorial([filaHistorial(1, 'paid'), filaHistorial(2, 'pending'), filaHistorial(3, 'pending')])} />);
    expect(screen.getByText('$8,400')).toBeTruthy(); // 3 × $2.800
    expect(screen.getByText('$5,600')).toBeTruthy(); // pendiente: 2 × $2.800
  });
});

describe('Puntos del mapa de la entrega en curso', () => {
  it('el punto de recogida sale de la ubicación real del negocio', () => {
    const [pedido] = formatearEntregaActual({
      ...filaActual,
      orders: { ...filaActual.orders, delivery_lat: 6.16, delivery_lng: -75.37, stores: { name: 'La Brasa', latitude: 6.1503, longitude: -75.3737 } },
    });
    expect(pedido.deliveries.pickup_coords).toEqual([6.1503, -75.3737]);
    expect(pedido.deliveries.delivery_coords).toEqual([6.16, -75.37]);
  });
  it('sin ubicación del negocio no inventa un punto de recogida', () => {
    const [pedido] = formatearEntregaActual(filaActual);
    expect(pedido.deliveries.pickup_coords).toBeNull();
  });
});
