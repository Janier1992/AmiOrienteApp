import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import HistoryOrdersTab from '../HistoryOrdersTab';
import { deliveryService } from '@/services/deliveryService';
import { chatService } from '@/services/chatService';

vi.mock('@/services/deliveryService', () => ({ deliveryService: { obtenerDetalleDeEntrega: vi.fn() } }));
vi.mock('@/services/chatService', () => ({ chatService: { obtenerMensajes: vi.fn(), urlDeFoto: vi.fn() } }));

const detalle = {
  order_id: 'a3f9c2d1-0000', status: 'Entregado', store_name: 'La Brasa', delivery_address: 'Cra 31 #27-10',
  total: 80000, delivery_fee: 4000, payment_method: 'efectivo',
  ordered_at: '2026-12-12T10:00:00Z', assigned_at: '2026-12-12T10:05:00Z', picked_up_at: '2026-12-12T10:15:00Z', delivered_at: '2026-12-12T10:30:00Z',
  proof_path: 'dom/a3f9c2d1-0000/1.jpg', proof_taken_at: '2026-12-12T10:29:00Z',
  items: [{ name: 'Hamburguesa', quantity: 2, price: 15000 }],
  payout: { amount: 2800, status: 'pending', paid_at: null },
};
const pedidos = [{ id: 'a3f9c2d1-0000', total: 80000, delivered_at: '2026-12-12T10:30:00Z', created_at: '2026-12-12T10:00:00Z' }];

beforeEach(() => {
  vi.clearAllMocks();
  deliveryService.obtenerDetalleDeEntrega.mockResolvedValue(detalle);
  chatService.obtenerMensajes.mockResolvedValue([
    { id: 'm1', sender_role: 'cliente', body: 'Ya bajo', created_at: '2026-12-12T10:25:00Z' },
    { id: 'm2', sender_role: 'domiciliario', body: 'Foto de la entrega', image_path: 'dom/a3f9c2d1-0000/1.jpg', created_at: '2026-12-12T10:29:00Z' },
  ]);
  chatService.urlDeFoto.mockResolvedValue('https://firmada.test/x.jpg');
});

describe('Historial del domiciliario: detalle de una entrega', () => {
  it('al tocar la entrega muestra productos, tiempos, ganancia, foto y conversación', async () => {
    render(<HistoryOrdersTab orders={pedidos} />);
    fireEvent.click(screen.getByRole('button', { name: /ver detalle del pedido a3f9c2d1/i }));
    expect(await screen.findByText(/La Brasa/)).toBeTruthy();
    expect(deliveryService.obtenerDetalleDeEntrega).toHaveBeenCalledWith('a3f9c2d1-0000');
    expect(screen.getByText(/2 × Hamburguesa/)).toBeTruthy();
    expect(screen.getByText(/Pendiente de pago/)).toBeTruthy();
    expect(screen.getByText('Ya bajo')).toBeTruthy();
    expect((await screen.findAllByAltText('Foto de la entrega')).length).toBeGreaterThan(0);
  });

  it('si no se puede cargar, muestra el error y permite reintentar', async () => {
    deliveryService.obtenerDetalleDeEntrega.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(detalle);
    render(<HistoryOrdersTab orders={pedidos} />);
    fireEvent.click(screen.getByRole('button', { name: /ver detalle/i }));
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    await waitFor(() => expect(screen.getByText(/La Brasa/)).toBeTruthy());
  });

  it('sin foto ni chat lo dice, sin fallar', async () => {
    deliveryService.obtenerDetalleDeEntrega.mockResolvedValue({ ...detalle, proof_path: null });
    chatService.obtenerMensajes.mockResolvedValue([]);
    render(<HistoryOrdersTab orders={pedidos} />);
    fireEvent.click(screen.getByRole('button', { name: /ver detalle/i }));
    expect(await screen.findByText(/No se tomó foto/)).toBeTruthy();
    expect(screen.getByText(/No hay mensajes guardados/)).toBeTruthy();
  });
});
