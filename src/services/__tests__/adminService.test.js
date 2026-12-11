import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mock as m } from './_supabaseMock';
import { adminService } from '../adminService';

vi.mock('@/lib/customSupabaseClient', async () => ({ supabase: (await import('./_supabaseMock')).mock.supabase }));

beforeEach(() => { m.estado.calls.length = 0; m.estado.result = { data: [], error: null }; vi.spyOn(console, 'error').mockImplementation(() => {}); });

describe('adminService', () => {
  it('esAdmin: sin usuario devuelve false sin consultar', async () => {
    expect(await adminService.esAdmin(null)).toBe(false);
    expect(m.estado.calls).toHaveLength(0);
  });
  it('esAdmin: true solo si el rol es admin', async () => {
    m.estado.result = { data: [{ role: 'admin' }], error: null };
    expect(await adminService.esAdmin('u1')).toBe(true);
    m.estado.result = { data: [{ role: 'customer' }], error: null };
    expect(await adminService.esAdmin('u1')).toBe(false);
  });
  it('esAdmin: un error de base de datos nunca concede permisos', async () => {
    m.estado.result = { data: null, error: { message: 'x' } };
    expect(await adminService.esAdmin('u1')).toBe(false);
  });
  it('obtenerTodasLasTiendas: devuelve [] ante error y la lista ante éxito', async () => {
    m.estado.result = { data: null, error: { message: 'x' } };
    expect(await adminService.obtenerTodasLasTiendas()).toEqual([]);
    m.estado.result = { data: [{ id: 's1' }], error: null };
    expect(await adminService.obtenerTodasLasTiendas()).toEqual([{ id: 's1' }]);
  });
  it('actualizarEstadoTienda: devuelve la fila actualizada', async () => {
    m.estado.result = { data: [{ id: 's1', status: 'approved' }], error: null };
    expect(await adminService.actualizarEstadoTienda('s1', 'approved')).toEqual({ id: 's1', status: 'approved' });
    expect(m.estado.calls).toContainEqual(['update', { status: 'approved' }]);
  });
  it('actualizarEstadoTienda: sin filas (RLS bloqueó) explica que la sesión no sirvió', async () => {
    m.estado.result = { data: [], error: null };
    await expect(adminService.actualizarEstadoTienda('s1', 'approved')).rejects.toThrow('no tuvo efecto');
  });
  it('actualizarModulosTienda: guarda con la función de la base y propaga errores', async () => {
    m.estado.rpc.mockResolvedValue({ data: ['pos'], error: null });
    expect(await adminService.actualizarModulosTienda('s1', ['pos'])).toEqual(['pos']);
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_set_store_modules', { p_store_id: 's1', p_disabled: ['pos'] });
    m.estado.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(adminService.actualizarModulosTienda('s1', [])).rejects.toThrow('boom');
  });
  it('actualizarModulosHabilitados: guarda la lista habilitada y confirma lo guardado', async () => {
    m.estado.rpc.mockResolvedValue({ data: ['orders', 'pos'], error: null });
    expect(await adminService.actualizarModulosHabilitados('s1', ['pos', 'orders'])).toEqual(['orders', 'pos']);
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_set_store_enabled_modules', { p_store_id: 's1', p_enabled: ['pos', 'orders'] });
    m.estado.rpc.mockResolvedValue({ data: ['orders'], error: null });
    await expect(adminService.actualizarModulosHabilitados('s1', ['pos'])).rejects.toThrow(/no quedaron guardados/i);
    m.estado.rpc.mockResolvedValue({ data: null, error: { message: 'Solo un administrador' } });
    await expect(adminService.actualizarModulosHabilitados('s1', [])).rejects.toThrow('Solo un administrador');
  });
  it('listarCuentas: llama a admin_list_accounts con el término (o null) y propaga errores', async () => {
    m.estado.rpc.mockResolvedValue({ data: [{ id: 'u1' }], error: null });
    expect(await adminService.listarCuentas('  ana ')).toEqual([{ id: 'u1' }]);
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_list_accounts', { p_search: 'ana' });
    await adminService.listarCuentas();
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_list_accounts', { p_search: null });
    m.estado.rpc.mockResolvedValue({ data: null, error: { message: 'Solo el administrador' } });
    await expect(adminService.listarCuentas()).rejects.toThrow('Solo el administrador');
  });
  it('eliminarCuenta: envía la cuenta y si se fuerza; exige la cuenta', async () => {
    m.estado.rpc.mockResolvedValue({ data: { stores_deleted: 1 }, error: null });
    expect(await adminService.eliminarCuenta('u9')).toEqual({ stores_deleted: 1 });
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_delete_account', { p_user_id: 'u9', p_force: false });
    await adminService.eliminarCuenta('u9', { forzar: true });
    expect(m.estado.rpc).toHaveBeenLastCalledWith('admin_delete_account', { p_user_id: 'u9', p_force: true });
    await expect(adminService.eliminarCuenta('')).rejects.toThrow('requerida');
    m.estado.rpc.mockResolvedValue({ data: null, error: { message: 'PEDIDOS_ACTIVOS: x' } });
    await expect(adminService.eliminarCuenta('u9')).rejects.toThrow('PEDIDOS_ACTIVOS');
  });
});
