import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useScreenWakeLock } from '../use-screen-wake-lock';

/** Simula el objeto que devuelve navigator.wakeLock.request('screen'). */
const crearSentinela = () => {
  const oyentes = [];
  const s = {
    released: false,
    addEventListener: (_evento, fn) => oyentes.push(fn),
    release: vi.fn(async () => {
      s.released = true;
      oyentes.forEach((fn) => fn());
    }),
  };
  return s;
};

let request;
let visibilidad = 'visible';

beforeEach(() => {
  visibilidad = 'visible';
  Object.defineProperty(document, 'visibilityState', { get: () => visibilidad, configurable: true });
  request = vi.fn(async () => crearSentinela());
  Object.defineProperty(global.navigator, 'wakeLock', { value: { request }, configurable: true });
});
afterEach(() => {
  delete global.navigator.wakeLock;
});

describe('useScreenWakeLock', () => {
  it('no retiene la pantalla si no hay entrega en curso', () => {
    const { result } = renderHook(() => useScreenWakeLock(false));
    expect(request).not.toHaveBeenCalled();
    expect(result.current.bloqueado).toBe(false);
  });

  it('retiene la pantalla mientras hay entrega y la suelta al terminar', async () => {
    const { result, rerender } = renderHook((activo) => useScreenWakeLock(activo), { initialProps: true });
    await waitFor(() => expect(result.current.bloqueado).toBe(true));
    expect(request).toHaveBeenCalledWith('screen');
    const sentinela = await request.mock.results[0].value;

    rerender(false);
    expect(sentinela.release).toHaveBeenCalled();
    expect(result.current.bloqueado).toBe(false);
  });

  it('vuelve a pedirla al regresar a la app (el navegador la suelta en segundo plano)', async () => {
    const { result } = renderHook(() => useScreenWakeLock(true));
    await waitFor(() => expect(result.current.bloqueado).toBe(true));
    const primera = await request.mock.results[0].value;

    visibilidad = 'hidden';
    await act(async () => { await primera.release(); });
    expect(result.current.bloqueado).toBe(false);

    visibilidad = 'visible';
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    await waitFor(() => expect(result.current.bloqueado).toBe(true));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('si el sistema la rechaza, informa que no está retenida (sin lanzar error)', async () => {
    request.mockRejectedValueOnce(new Error('Batería baja'));
    const { result } = renderHook(() => useScreenWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(result.current.bloqueado).toBe(false);
    expect(result.current.soportado).toBe(true);
  });

  it('en un navegador sin la función, indica que no es compatible', () => {
    delete global.navigator.wakeLock;
    const { result } = renderHook(() => useScreenWakeLock(true));
    expect(result.current.soportado).toBe(false);
    expect(result.current.bloqueado).toBe(false);
  });
});
