import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePosicionAnimada } from '../use-posicion-animada';

let cola; let reloj;
beforeEach(() => {
  cola = []; reloj = 0;
  vi.stubGlobal('requestAnimationFrame', (cb) => { cola.push(cb); return cola.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.spyOn(performance, 'now').mockImplementation(() => reloj);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const avanzar = (ms) => { reloj += ms; const pendientes = cola.splice(0); act(() => pendientes.forEach((cb) => cb(reloj))); };

describe('usePosicionAnimada', () => {
  it('la primera posición se muestra tal cual', () => {
    const { result } = renderHook(() => usePosicionAnimada([6.1, -75.3], 1000));
    expect(result.current).toEqual([6.1, -75.3]);
  });

  it('al llegar un punto nuevo se desliza hasta él y termina exactamente en él', () => {
    const { result, rerender } = renderHook(({ d }) => usePosicionAnimada(d, 1000), { initialProps: { d: [6.1, -75.3] } });
    rerender({ d: [6.2, -75.3] });
    avanzar(500);
    expect(result.current[0]).toBeGreaterThan(6.1);
    expect(result.current[0]).toBeLessThan(6.2);
    avanzar(600);
    expect(result.current).toEqual([6.2, -75.3]);
  });

  it('sin destino devuelve null; sin requestAnimationFrame salta directo', () => {
    const { result, rerender } = renderHook(({ d }) => usePosicionAnimada(d, 1000), { initialProps: { d: null } });
    expect(result.current).toBeNull();
    vi.stubGlobal('requestAnimationFrame', undefined);
    rerender({ d: [6.3, -75.3] });
    expect(result.current).toEqual([6.3, -75.3]);
  });
});
