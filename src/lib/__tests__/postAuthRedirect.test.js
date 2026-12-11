import { describe, it, expect, beforeEach } from 'vitest';
import { consumirDestinoPostAuth, guardarDestinoPostAuth, leerDestinoPostAuth, VIGENCIA_MS } from '../postAuthRedirect';

beforeEach(() => localStorage.clear());

describe('destino después de registrarse / iniciar sesión', () => {
  it('guarda una ruta interna y se consume una sola vez', () => {
    guardarDestinoPostAuth('/checkout');
    expect(leerDestinoPostAuth()).toBe('/checkout');
    expect(consumirDestinoPostAuth()).toBe('/checkout');
    expect(consumirDestinoPostAuth()).toBeNull();
  });

  it('rechaza rutas externas o peligrosas', () => {
    ['//sitio-malo.com', 'https://sitio-malo.com', '/\\sitio.com', 'checkout', ''].forEach((ruta) => {
      guardarDestinoPostAuth(ruta);
      expect(leerDestinoPostAuth()).toBeNull();
    });
  });

  it('vence después de 24 horas', () => {
    const ahora = 1_000_000;
    guardarDestinoPostAuth('/checkout', ahora);
    expect(leerDestinoPostAuth(ahora + VIGENCIA_MS - 1)).toBe('/checkout');
    expect(leerDestinoPostAuth(ahora + VIGENCIA_MS + 1)).toBeNull();
  });

  it('un dato dañado no rompe nada', () => {
    localStorage.setItem('amio.postAuthRedirect', '{no es json');
    expect(leerDestinoPostAuth()).toBeNull();
  });
});
