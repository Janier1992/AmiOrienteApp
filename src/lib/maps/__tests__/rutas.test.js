import { describe, it, expect, vi } from 'vitest';
import { calcularRutaGoogle } from '../rutaGoogle';
import { debeRecalcularRuta } from '../recalculoDeRuta';

const googleCon = (computeRoutes) => ({ maps: { importLibrary: vi.fn().mockResolvedValue({ Route: { computeRoutes } }) } });
const A = [6.17, -75.34];
const B = [6.18, -75.33];

describe('calcularRutaGoogle', () => {
  it('devuelve puntos, metros y segundos de la primera ruta, pidiendo tráfico y solo los campos necesarios', async () => {
    const computeRoutes = vi.fn().mockResolvedValue({
      routes: [{ path: [{ lat: 6.17, lng: -75.34 }, { lat: 6.175, lng: -75.335 }, { lat: 6.18, lng: -75.33 }], distanceMeters: 1500, durationMillis: 240000 }],
    });
    const r = await calcularRutaGoogle(A, B, { google: googleCon(computeRoutes) });
    expect(r).toEqual({ puntos: [[6.17, -75.34], [6.175, -75.335], [6.18, -75.33]], metros: 1500, segundos: 240 });
    const pedido = computeRoutes.mock.calls[0][0];
    expect(pedido.travelMode).toBe('DRIVING');
    expect(pedido.routingPreference).toBe('TRAFFIC_AWARE');
    expect(pedido.fields).toEqual(['path', 'distanceMeters', 'durationMillis']);
    expect(pedido.origin).toEqual({ lat: 6.17, lng: -75.34 });
  });

  it('sin Google, sin puntos, sin ruta o con error devuelve null y nunca lanza', async () => {
    expect(await calcularRutaGoogle(A, B, { google: undefined })).toBeNull();
    expect(await calcularRutaGoogle(null, B, { google: googleCon(vi.fn()) })).toBeNull();
    expect(await calcularRutaGoogle(A, B, { google: googleCon(vi.fn().mockResolvedValue({ routes: [] })) })).toBeNull();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await calcularRutaGoogle(A, B, { google: googleCon(vi.fn().mockRejectedValue(new Error('cuota'))) })).toBeNull();
    error.mockRestore();
  });

  it('metros y segundos ausentes quedan en null', async () => {
    const r = await calcularRutaGoogle(A, B, { google: googleCon(vi.fn().mockResolvedValue({ routes: [{ path: [{ lat: 1, lng: 1 }, { lat: 2, lng: 2 }] }] })) });
    expect(r.metros).toBeNull();
    expect(r.segundos).toBeNull();
  });
});

describe('debeRecalcularRuta (cada cálculo se cobra)', () => {
  const ultimo = { origen: A, destino: B, t: 0 };
  it('la primera vez sí; sin origen o destino no', () => {
    expect(debeRecalcularRuta({ ultimo: null, origen: A, destino: B, ahora: 0 })).toBe(true);
    expect(debeRecalcularRuta({ ultimo: null, origen: null, destino: B, ahora: 0 })).toBe(false);
  });
  it('si cambia el destino, sí (aunque sea pronto)', () => {
    expect(debeRecalcularRuta({ ultimo, origen: A, destino: [6.2, -75.3], ahora: 1000 })).toBe(true);
  });
  it('antes de 60 s no, aunque se haya movido', () => {
    expect(debeRecalcularRuta({ ultimo, origen: [6.18, -75.34], destino: B, ahora: 30000 })).toBe(false);
  });
  it('pasados 60 s: solo si se movió 200 m o más', () => {
    expect(debeRecalcularRuta({ ultimo, origen: [6.171, -75.34], destino: B, ahora: 61000 })).toBe(false); // ~110 m
    expect(debeRecalcularRuta({ ultimo, origen: [6.172, -75.34], destino: B, ahora: 61000 })).toBe(true); // ~220 m
  });
});
