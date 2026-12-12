import { describe, it, expect, beforeEach } from 'vitest';
import { marcarCierreDeSesion, cierreDeSesionReciente, reiniciarCierreDeSesion } from '../cierreDeSesion';

beforeEach(() => reiniciarCierreDeSesion());

describe('cierre de sesión voluntario', () => {
  it('sin cierre previo no es reciente', () => {
    expect(cierreDeSesionReciente()).toBe(false);
  });
  it('es reciente justo después de marcarlo y deja de serlo pasada la ventana', () => {
    marcarCierreDeSesion(1_000_000);
    expect(cierreDeSesionReciente(4000, 1_001_000)).toBe(true);
    expect(cierreDeSesionReciente(4000, 1_004_001)).toBe(false);
  });
});
