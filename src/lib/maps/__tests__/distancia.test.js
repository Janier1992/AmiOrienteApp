import { describe, it, expect } from 'vitest';
import { distanciaMetros, formatearDistancia, minutosEstimados, estadoDelTrayecto } from '../distancia';
import { interpolar, suavizado } from '../animacion';
import { debeEnviarUbicacion } from '../envioDeUbicacion';

const PARQUE = [6.1736, -75.3358];

describe('distanciaMetros', () => {
  it('0 entre el mismo punto', () => expect(distanciaMetros(PARQUE, PARQUE)).toBeCloseTo(0, 5));
  it('~111 km por grado de latitud', () => expect(distanciaMetros([6, -75], [7, -75])).toBeGreaterThan(110000));
  it('~1,1 km por 0,01° de latitud', () => expect(Math.round(distanciaMetros([6.17, -75.33], [6.18, -75.33]))).toBeCloseTo(1112, -1));
  it('sin puntos válidos devuelve null', () => {
    expect(distanciaMetros(null, PARQUE)).toBeNull();
    expect(distanciaMetros([NaN, 1], PARQUE)).toBeNull();
  });
});

describe('formato y tiempo', () => {
  it('metros y kilómetros', () => {
    expect(formatearDistancia(347)).toBe('350 m');
    expect(formatearDistancia(4)).toBe('10 m');
    expect(formatearDistancia(1234)).toBe('1,2 km');
    expect(formatearDistancia(NaN)).toBe('');
  });
  it('minutos aproximados a 20 km/h, mínimo 1', () => {
    expect(minutosEstimados(2000)).toBe(6);
    expect(minutosEstimados(10)).toBe(1);
    expect(minutosEstimados(NaN)).toBeNull();
  });
});

describe('estadoDelTrayecto', () => {
  const cliente = [6.18, -75.33];
  const negocio = [6.17, -75.34];
  it('sin posición del domiciliario no hay estado', () => {
    expect(estadoDelTrayecto({ estado: 'Asignado', posicion: null, recogida: negocio, entrega: cliente })).toBeNull();
  });
  it('asignado: va al negocio', () => {
    const e = estadoDelTrayecto({ estado: 'Asignado', posicion: [6.171, -75.339], recogida: negocio, entrega: cliente });
    expect(e.destino).toBe('negocio');
    expect(e.texto).toMatch(/va al negocio/);
  });
  it('recogido o sin estado: va a la entrega; a menos de 300 m está cerca', () => {
    expect(estadoDelTrayecto({ estado: 'Recogido', posicion: negocio, recogida: negocio, entrega: cliente }).destino).toBe('cliente');
    const cerca = estadoDelTrayecto({ estado: 'En camino', posicion: [6.1801, -75.3301], recogida: negocio, entrega: cliente });
    expect(cerca.cerca).toBe(true);
    expect(cerca.texto).toMatch(/cerca/);
  });
  it('asignado pero sin punto del negocio: usa la entrega', () => {
    expect(estadoDelTrayecto({ estado: 'Asignado', posicion: negocio, recogida: null, entrega: cliente }).destino).toBe('cliente');
  });
  it('sin punto de destino: texto sin distancia', () => {
    const e = estadoDelTrayecto({ estado: 'En camino', posicion: negocio, recogida: null, entrega: null });
    expect(e.metros).toBeNull();
    expect(e.minutos).toBeNull();
  });
});

describe('animación', () => {
  it('interpola entre dos puntos y no pasa del destino', () => {
    expect(interpolar([0, 0], [10, 20], 0.5)).toEqual([5, 10]);
    expect(interpolar([0, 0], [10, 20], 2)).toEqual([10, 20]);
    expect(interpolar([0, 0], [10, 20], -1)).toEqual([0, 0]);
  });
  it('el suavizado va de 0 a 1', () => {
    expect(suavizado(0)).toBe(0);
    expect(suavizado(1)).toBe(1);
    expect(suavizado(0.5)).toBeCloseTo(0.5);
  });
});

describe('debeEnviarUbicacion', () => {
  const base = { ultimo: { pos: [6.17, -75.33], t: 0 }, pos: [6.17, -75.33], minMs: 8000, minMetros: 15, maxMs: 60000 };
  it('la primera vez siempre', () => expect(debeEnviarUbicacion({ ...base, ultimo: null, ahora: 0 })).toBe(true));
  it('antes de 8 s no, aunque se haya movido', () => expect(debeEnviarUbicacion({ ...base, pos: [6.18, -75.33], ahora: 5000 })).toBe(false));
  it('pasados 8 s y movido 15 m o más, sí', () => expect(debeEnviarUbicacion({ ...base, pos: [6.1702, -75.33], ahora: 9000 })).toBe(true));
  it('pasados 8 s pero quieto, no', () => expect(debeEnviarUbicacion({ ...base, ahora: 20000 })).toBe(false));
  it('quieto, a los 60 s se renueva (latido)', () => expect(debeEnviarUbicacion({ ...base, ahora: 60000 })).toBe(true));
});
