import { describe, it, expect, vi, afterEach } from 'vitest';
import { almacenLocal } from '../almacenamiento';

afterEach(() => vi.restoreAllMocks());

describe('almacenLocal', () => {
  it('usa localStorage cuando está disponible', () => {
    almacenLocal.setItem('k1', 'v1');
    expect(window.localStorage.getItem('k1')).toBe('v1');
    expect(almacenLocal.getItem('k1')).toBe('v1');
    almacenLocal.removeItem('k1');
    expect(almacenLocal.getItem('k1')).toBeNull();
  });

  it('si el navegador bloquea el almacenamiento (iPhone con cookies bloqueadas) NO lanza y guarda en memoria', () => {
    const bloqueo = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(bloqueo);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(bloqueo);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(bloqueo);
    expect(() => almacenLocal.getItem('tema')).not.toThrow();
    expect(almacenLocal.getItem('tema-x')).toBeNull();
    expect(() => almacenLocal.setItem('tema-x', 'dark')).not.toThrow();
    expect(almacenLocal.getItem('tema-x')).toBe('dark'); // recordado en memoria durante la sesión
    expect(() => almacenLocal.removeItem('tema-x')).not.toThrow();
    expect(almacenLocal.getItem('tema-x')).toBeNull();
  });
});
