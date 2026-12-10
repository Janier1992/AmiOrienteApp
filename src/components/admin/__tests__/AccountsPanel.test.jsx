import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AccountsPanel from '../AccountsPanel';
import { adminService } from '@/services/adminService';
import { toast } from '@/components/ui/use-toast';

vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/services/adminService', () => ({
  PEDIDOS_ACTIVOS: 'PEDIDOS_ACTIVOS:',
  adminService: { listarCuentas: vi.fn(), eliminarCuenta: vi.fn() },
}));

const cuenta = (extra = {}) => ({
  id: 'u1', email: 'tienda@prueba.co', full_name: 'Dueña Prueba', role: 'tienda', has_profile: true,
  created_at: '2026-12-01T10:00:00Z', last_sign_in_at: null, stores: 'Tienda Prueba', open_orders: 0, ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  adminService.listarCuentas.mockResolvedValue([
    cuenta(),
    cuenta({ id: 'u2', email: 'admin@x.co', role: 'admin', stores: null }),
    cuenta({ id: 'u3', email: 'huerfano@x.co', role: null, has_profile: false, full_name: null, stores: null }),
  ]);
});

const abrirEliminar = async () => {
  render(<AccountsPanel />);
  await screen.findByText('tienda@prueba.co');
  fireEvent.click(screen.getAllByText('Eliminar')[0]);
};

describe('AccountsPanel', () => {
  it('lista las cuentas, marca el acceso sin perfil y no ofrece eliminar a un administrador', async () => {
    render(<AccountsPanel />);
    expect(await screen.findByText('tienda@prueba.co')).toBeTruthy();
    expect(screen.getByText('Acceso sin perfil')).toBeTruthy();
    expect(screen.getByText('Negocio')).toBeTruthy();
    // 3 cuentas, solo 2 con botón (la del administrador no)
    expect(screen.getAllByText('Eliminar')).toHaveLength(2);
  });

  it('busca con el término escrito', async () => {
    render(<AccountsPanel />);
    await screen.findByText('tienda@prueba.co');
    fireEvent.change(screen.getByLabelText('Buscar cuentas'), { target: { value: 'tienda' } });
    fireEvent.click(screen.getByText('Buscar'));
    await waitFor(() => expect(adminService.listarCuentas).toHaveBeenLastCalledWith('tienda'));
  });

  it('exige escribir el correo para habilitar el borrado y luego elimina y recarga', async () => {
    adminService.eliminarCuenta.mockResolvedValue({ stores_deleted: 1, orders_deleted: 2, deliveries_released: 0 });
    await abrirEliminar();
    const boton = screen.getByText('Eliminar definitivamente');
    expect(boton.closest('button').disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Confirmación'), { target: { value: 'otro@correo.co' } });
    expect(boton.closest('button').disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Confirmación'), { target: { value: 'TIENDA@prueba.co' } });
    expect(boton.closest('button').disabled).toBe(false);
    fireEvent.click(boton);
    await waitFor(() => expect(adminService.eliminarCuenta).toHaveBeenCalledWith('u1', { forzar: false }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Cuenta eliminada' })));
    expect(toast.mock.calls[0][0].description).toMatch(/1 negocio, 2 pedidos/);
    expect(adminService.listarCuentas).toHaveBeenCalledTimes(2);
  });

  it('si hay pedidos sin terminar avisa y ofrece eliminar de todos modos', async () => {
    adminService.eliminarCuenta
      .mockRejectedValueOnce(new Error('PEDIDOS_ACTIVOS: la cuenta tiene 2 pedido(s) sin terminar.'))
      .mockResolvedValueOnce({ stores_deleted: 0, orders_deleted: 2, deliveries_released: 0 });
    await abrirEliminar();
    fireEvent.change(screen.getByLabelText('Confirmación'), { target: { value: 'tienda@prueba.co' } });
    fireEvent.click(screen.getByText('Eliminar definitivamente'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(toast).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Eliminar de todos modos'));
    await waitFor(() => expect(adminService.eliminarCuenta).toHaveBeenLastCalledWith('u1', { forzar: true }));
  });

  it('muestra el mensaje del servidor si falla por otra causa', async () => {
    adminService.eliminarCuenta.mockRejectedValue(new Error('No se puede eliminar a otro administrador.'));
    await abrirEliminar();
    fireEvent.change(screen.getByLabelText('Confirmación'), { target: { value: 'tienda@prueba.co' } });
    fireEvent.click(screen.getByText('Eliminar definitivamente'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive', description: 'No se puede eliminar a otro administrador.' })));
  });

  it('muestra el error al cargar y permite reintentar', async () => {
    adminService.listarCuentas.mockRejectedValueOnce(new Error('sin permiso'));
    render(<AccountsPanel />);
    expect(await screen.findByText(/No pudimos cargar las cuentas: sin permiso/)).toBeTruthy();
    fireEvent.click(screen.getByText('Reintentar'));
    expect(await screen.findByText('tienda@prueba.co')).toBeTruthy();
  });
});
