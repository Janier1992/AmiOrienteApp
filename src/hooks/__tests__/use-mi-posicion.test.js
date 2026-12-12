import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMiPosicion } from '../use-mi-posicion';

let avisar; const limpiar = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(global.navigator, 'geolocation', {
    configurable: true,
    value: { watchPosition: vi.fn((ok) => { avisar = ok; return 7; }), clearWatch: limpiar },
  });
});

describe('useMiPosicion', () => {
  it('entrega la posición real en vivo y la libera al salir', () => {
    const { result, unmount } = renderHook(() => useMiPosicion(true));
    expect(result.current).toBeNull();
    act(() => avisar({ coords: { latitude: 6.15, longitude: -75.37, accuracy: 9.4 } }));
    expect(result.current).toEqual({ lat: 6.15, lng: -75.37, precision: 9 });
    unmount();
    expect(limpiar).toHaveBeenCalledWith(7);
  });
  it('desactivado no pide el GPS', () => {
    renderHook(() => useMiPosicion(false));
    expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
  });
});
