import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ClientErrorsPanel from '../ClientErrorsPanel';
import { clientErrorService } from '@/services/clientErrorService';
import { toast } from '@/components/ui/use-toast';

vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/services/clientErrorService', () => ({ clientErrorService: { listar: vi.fn(), resolver: vi.fn() } }));

const fallo = (extra = {}) => ({
  fingerprint: 'f1', source: 'pantalla', message: 'No se pudo leer la propiedad total',
  route: '/checkout', occurrences: 3, affected_users: 2, anonymous_occurrences: 1, roles: 'cliente',
  first_seen: '2026-12-01T10:00:00Z', last_seen: '2026-12-02T10:00:00Z',
  last_stack: 'TypeError at CheckoutPage', last_app_version: 'abc1234', last_user_agent: 'Android', is_open: true,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  clientErrorService.listar.mockResolvedValue([fallo()]);
});

describe('ClientErrorsPanel', () => {
  it('lista los errores abiertos con cuántas veces y a cuántas personas afectó', async () => {
    render(<ClientErrorsPanel />);
    expect(await screen.findByText('No se pudo leer la propiedad total')).toBeTruthy();
    expect(screen.getByText(/Pantalla que falló · Pantalla: \/checkout/)).toBeTruthy();
    expect(screen.getByText(/3 veces · 2 personas con cuenta y 1 vez sin sesión/)).toBeTruthy();
    expect(screen.getByText(/Versión abc1234/)).toBeTruthy();
    expect(screen.getByText(/1 error abierto/)).toBeTruthy();
    expect(clientErrorService.listar).toHaveBeenCalledWith({ soloAbiertos: true });
  });

  it('muestra el detalle técnico solo al pedirlo', async () => {
    render(<ClientErrorsPanel />);
    await screen.findByText('No se pudo leer la propiedad total');
    expect(screen.queryByText('TypeError at CheckoutPage')).toBeNull();
    fireEvent.click(screen.getByText('Ver detalle técnico'));
    expect(screen.getByText('TypeError at CheckoutPage')).toBeTruthy();
  });

  it('marca un error como resuelto y recarga la lista', async () => {
    clientErrorService.resolver.mockResolvedValue(3);
    render(<ClientErrorsPanel />);
    await screen.findByText('No se pudo leer la propiedad total');
    clientErrorService.listar.mockResolvedValue([]);
    fireEvent.click(screen.getByText('Marcar resuelto'));
    await waitFor(() => expect(clientErrorService.resolver).toHaveBeenCalledWith('f1'));
    expect(await screen.findByText(/No hay errores abiertos registrados/)).toBeTruthy();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Marcado como resuelto' }));
  });

  it('distingue «falló» de «no hay» y permite reintentar', async () => {
    clientErrorService.listar.mockRejectedValueOnce(new Error('Solo el administrador puede ver los errores.'));
    render(<ClientErrorsPanel />);
    expect(await screen.findByText(/No pudimos cargar los errores: Solo el administrador/)).toBeTruthy();
    fireEvent.click(screen.getByText('Reintentar'));
    expect(await screen.findByText('No se pudo leer la propiedad total')).toBeTruthy();
  });

  it('los resueltos no ofrecen el botón de resolver', async () => {
    clientErrorService.listar.mockResolvedValue([fallo({ is_open: false })]);
    render(<ClientErrorsPanel />);
    await screen.findByText('No se pudo leer la propiedad total');
    expect(screen.getByText('Resuelto')).toBeTruthy();
    expect(screen.queryByText('Marcar resuelto')).toBeNull();
  });
});
