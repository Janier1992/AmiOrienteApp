import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PaymentResultPage from '../PaymentResultPage';
import { confirmarPagoEnLinea } from '@/lib/pagosEnLinea';

vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/lib/pagosEnLinea', async () => {
  const real = await vi.importActual('../../lib/pagosEnLinea.js').catch(() => ({}));
  return { ...real, confirmarPagoEnLinea: vi.fn(), iniciarPagoEnLinea: vi.fn() };
});
vi.mock('@/lib/customSupabaseClient', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

const PEDIDO = '11111111-2222-3333-4444-555555555555';
const abrir = (search = `?order_id=${PEDIDO}&id=tx-123`) => render(<MemoryRouter initialEntries={[`/pago-resultado${search}`]}><PaymentResultPage esperaMs={5} /></MemoryRouter>);

beforeEach(() => vi.clearAllMocks());

describe('Resultado del pago en línea', () => {
  it('pago aprobado: confirma con el servidor y lo celebra', async () => {
    confirmarPagoEnLinea.mockResolvedValue({ pedido: 'Pendiente', pago: 'APPROVED' });
    abrir();
    expect(await screen.findByText('¡Pago recibido!')).toBeTruthy();
    expect(confirmarPagoEnLinea).toHaveBeenCalledWith(PEDIDO, 'tx-123');
  });

  it('pago rechazado: avisa que no se cobró y ofrece reintentar', async () => {
    confirmarPagoEnLinea.mockResolvedValue({ pedido: 'Esperando pago', pago: 'DECLINED' });
    abrir();
    expect(await screen.findByText('El pago no se completó')).toBeTruthy();
    expect(screen.getByRole('button', { name: /intentar pagar de nuevo/i })).toBeTruthy();
  });

  it('pago pendiente: sigue consultando hasta que se aprueba', async () => {
    confirmarPagoEnLinea
      .mockResolvedValueOnce({ pedido: 'Esperando pago', pago: 'PENDING' })
      .mockResolvedValue({ pedido: 'Pendiente', pago: 'APPROVED' });
    abrir();
    expect(await screen.findByText('Confirmando tu pago…')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('¡Pago recibido!')).toBeTruthy());
    expect(confirmarPagoEnLinea.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('pedido cancelado: lo dice', async () => {
    confirmarPagoEnLinea.mockResolvedValue({ pedido: 'Cancelado', pago: null });
    abrir();
    expect(await screen.findByText('El pedido fue cancelado')).toBeTruthy();
  });

  it('sin pedido en la dirección: no consulta y manda a «Mis pedidos»', () => {
    abrir('');
    expect(screen.getByText('No encontramos tu pago')).toBeTruthy();
    expect(confirmarPagoEnLinea).not.toHaveBeenCalled();
  });
});
