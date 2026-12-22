import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDriverLocationSharing } from '../use-driver-location-sharing';
import { deliveryService } from '@/services/deliveryService';
import { LOCATION_UPDATE_INTERVAL, LOCATION_MIN_INTERVAL_MS } from '@/lib/constants';

vi.mock('@/services/deliveryService', () => ({
  deliveryService: { actualizarUbicacion: vi.fn() },
}));

const watchPosition = vi.fn();
const clearWatch = vi.fn();
let alLeer;
const leer = (lat, lng) => alLeer({ coords: { latitude: lat, longitude: lng } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  deliveryService.actualizarUbicacion.mockResolvedValue();
  watchPosition.mockImplementation((ok) => { alLeer = ok; return 7; });
  Object.defineProperty(global.navigator, 'geolocation', { value: { watchPosition, clearWatch }, configurable: true });
});
afterEach(() => vi.useRealTimers());

const montar = (props) => renderHook((p) => useDriverLocationSharing(p), { initialProps: props });

describe('useDriverLocationSharing', () => {
  it('no comparte la ubicación si está conectado pero sin entrega en curso', () => {
    montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: false });
    vi.advanceTimersByTime(LOCATION_UPDATE_INTERVAL * 3);
    expect(watchPosition).not.toHaveBeenCalled();
  });

  it('no comparte la ubicación si hay entrega pero está desconectado', () => {
    montar({ userId: 'u1', conectado: false, tieneEntregaEnCurso: true });
    expect(watchPosition).not.toHaveBeenCalled();
  });

  it('envía la primera lectura enseguida', () => {
    montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: true });
    leer(6.1, -75.4);
    expect(deliveryService.actualizarUbicacion).toHaveBeenCalledWith('u1', 6.1, -75.4);
  });

  it('en movimiento envía cada 8 s o más y al recorrer 15 m o más; no antes', async () => {
    montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: true });
    leer(6.1, -75.4);
    await vi.advanceTimersByTimeAsync(3000);
    leer(6.101, -75.4); // se movió ~111 m pero pasaron solo 3 s
    expect(deliveryService.actualizarUbicacion).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(LOCATION_MIN_INTERVAL_MS);
    leer(6.101, -75.4);
    expect(deliveryService.actualizarUbicacion).toHaveBeenCalledTimes(2);
  });

  it('quieto no envía en cada lectura; el latido renueva la última posición cada 60 s', async () => {
    montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: true });
    leer(6.1, -75.4);
    vi.advanceTimersByTime(20000);
    leer(6.1, -75.4);
    expect(deliveryService.actualizarUbicacion).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(LOCATION_UPDATE_INTERVAL);
    expect(deliveryService.actualizarUbicacion).toHaveBeenCalledTimes(2);
  });

  it('deja de enviar y libera el GPS al terminar la entrega', () => {
    const { rerender } = montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: true });
    leer(6.1, -75.4);
    rerender({ userId: 'u1', conectado: true, tieneEntregaEnCurso: false });
    expect(clearWatch).toHaveBeenCalledWith(7);
    deliveryService.actualizarUbicacion.mockClear();
    vi.advanceTimersByTime(LOCATION_UPDATE_INTERVAL * 3);
    leer(6.2, -75.4); // una lectura tardía no se envía
    expect(deliveryService.actualizarUbicacion).not.toHaveBeenCalled();
  });

  it('deja de enviar al desmontar', () => {
    const { unmount } = montar({ userId: 'u1', conectado: true, tieneEntregaEnCurso: true });
    leer(6.1, -75.4);
    unmount();
    deliveryService.actualizarUbicacion.mockClear();
    vi.advanceTimersByTime(LOCATION_UPDATE_INTERVAL * 2);
    expect(clearWatch).toHaveBeenCalled();
    expect(deliveryService.actualizarUbicacion).not.toHaveBeenCalled();
  });
});
