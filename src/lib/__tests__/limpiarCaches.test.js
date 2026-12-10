import { describe, it, expect, vi } from 'vitest';
import { limpiarCachesDeDatos, CACHES_CON_DATOS } from '../limpiarCaches';

const almacen = (nombres) => ({
  keys: vi.fn().mockResolvedValue([...nombres]),
  delete: vi.fn().mockResolvedValue(true),
});

describe('limpiarCachesDeDatos', () => {
  it('borra solo las cachés que pudieron guardar datos de personas', async () => {
    const a = almacen(['supabase-api-cache', 'images-cache', 'workbox-precache-v2', 'mioriente-prod-v6']);
    const borradas = await limpiarCachesDeDatos(a);
    expect(borradas.sort()).toEqual([...CACHES_CON_DATOS].sort());
    expect(a.delete).toHaveBeenCalledTimes(2);
    expect(a.delete).not.toHaveBeenCalledWith('images-cache');
    expect(a.delete).not.toHaveBeenCalledWith('workbox-precache-v2');
  });

  it('si no hay nada que borrar no hace nada', async () => {
    const a = almacen(['images-cache']);
    expect(await limpiarCachesDeDatos(a)).toEqual([]);
    expect(a.delete).not.toHaveBeenCalled();
  });

  it('no lanza si el navegador no soporta cachés o si falla al leerlas', async () => {
    expect(await limpiarCachesDeDatos(undefined)).toEqual([]);
    expect(await limpiarCachesDeDatos({})).toEqual([]);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await limpiarCachesDeDatos({ keys: () => Promise.reject(new Error('x')), delete: vi.fn() })).toEqual([]);
  });
});
