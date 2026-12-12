import { describe, it, expect, vi } from 'vitest';
import { esErrorDeCarga, recargarUnaVez, importarConReintento } from '../recargaPorVersion';

const memoria = () => {
  const d = new Map();
  return { getItem: (k) => (d.has(k) ? d.get(k) : null), setItem: (k, v) => d.set(k, v) };
};

describe('esErrorDeCarga', () => {
  it('reconoce los errores de archivos de una versión vieja', () => {
    expect(esErrorDeCarga(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a-1.js'))).toBe(true);
    expect(esErrorDeCarga(new Error('error loading dynamically imported module'))).toBe(true);
    expect(esErrorDeCarga(new Error('Importing a module script failed.'))).toBe(true);
    expect(esErrorDeCarga({ name: 'ChunkLoadError', message: 'Loading chunk 5 failed.' })).toBe(true);
  });
  it('no confunde errores de lógica', () => {
    expect(esErrorDeCarga(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(esErrorDeCarga(null)).toBe(false);
  });
});

describe('recargarUnaVez', () => {
  it('recarga la primera vez y no repite dentro del minuto (sin bucles)', () => {
    const storage = memoria();
    const recargar = vi.fn();
    expect(recargarUnaVez({ storage, ahora: 1_000_000, recargar })).toBe(true);
    expect(recargarUnaVez({ storage, ahora: 1_030_000, recargar })).toBe(false);
    expect(recargar).toHaveBeenCalledTimes(1);
    expect(recargarUnaVez({ storage, ahora: 1_070_000, recargar })).toBe(true);
    expect(recargar).toHaveBeenCalledTimes(2);
  });
  it('sin almacenamiento no recarga', () => {
    const recargar = vi.fn();
    expect(recargarUnaVez({ storage: null, recargar })).toBe(false);
    expect(recargar).not.toHaveBeenCalled();
  });
});

describe('importarConReintento', () => {
  const fallo = () => new TypeError('Failed to fetch dynamically imported module: x');
  it('devuelve el módulo si carga a la primera', async () => {
    await expect(importarConReintento(async () => 'ok')).resolves.toBe('ok');
  });
  it('reintenta y se recupera de un fallo pasajero', async () => {
    const importar = vi.fn().mockRejectedValueOnce(fallo()).mockResolvedValueOnce('ok');
    await expect(importarConReintento(importar, { pausaMs: 1, recargar: vi.fn() })).resolves.toBe('ok');
    expect(importar).toHaveBeenCalledTimes(2);
  });
  it('si siguen fallando, pide recargar la app una vez', async () => {
    const recargar = vi.fn(() => true);
    const resultado = importarConReintento(() => Promise.reject(fallo()), { intentos: 1, pausaMs: 1, recargar });
    const gana = await Promise.race([resultado.then(() => 'resuelta'), new Promise((r) => setTimeout(() => r('pendiente'), 100))]);
    expect(recargar).toHaveBeenCalledTimes(1);
    expect(gana).toBe('pendiente');
  });
  it('si ya se recargó, lanza el error original', async () => {
    await expect(importarConReintento(() => Promise.reject(fallo()), { intentos: 0, pausaMs: 1, recargar: () => false })).rejects.toThrow(/dynamically imported/);
  });
  it('un error de lógica no se reintenta ni recarga', async () => {
    const importar = vi.fn().mockRejectedValue(new Error('boom'));
    const recargar = vi.fn();
    await expect(importarConReintento(importar, { pausaMs: 1, recargar })).rejects.toThrow('boom');
    expect(importar).toHaveBeenCalledTimes(1);
    expect(recargar).not.toHaveBeenCalled();
  });
});
