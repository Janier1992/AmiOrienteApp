import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePWAInstall } from '../use-pwa-install';

const consultaAntigua = () => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }); // Safari < 14: sin addEventListener

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => consultaAntigua()) });
});

describe('usePWAInstall', () => {
  it('no se rompe en navegadores cuyo matchMedia solo tiene addListener (iPhone antiguo)', () => {
    expect(() => renderHook(() => usePWAInstall())).not.toThrow();
  });
  it('detecta iPhone para mostrar las instrucciones de «Agregar a pantalla de inicio»', () => {
    Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' });
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.isIOS).toBe(true);
  });
});
