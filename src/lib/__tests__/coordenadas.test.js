import { describe, it, expect } from 'vitest';
import { parCoordenadas, parDeArreglo } from '../maps/coordenadas';

describe('parCoordenadas', () => {
  it('acepta números y textos numéricos', () => {
    expect(parCoordenadas(6.15, -75.37)).toEqual([6.15, -75.37]);
    expect(parCoordenadas('6.15', '-75.37')).toEqual([6.15, -75.37]);
    expect(parCoordenadas(0, 0)).toEqual([0, 0]);
  });
  it('rechaza lo que rompe a Leaflet («Invalid LatLng object»)', () => {
    expect(parCoordenadas(undefined, undefined)).toBeNull();
    expect(parCoordenadas(null, 3)).toBeNull();
    expect(parCoordenadas('', '')).toBeNull();
    expect(parCoordenadas(NaN, 1)).toBeNull();
    expect(parCoordenadas('abc', 1)).toBeNull();
  });
  it('parDeArreglo tolera arreglos incompletos y valores que no son arreglos', () => {
    expect(parDeArreglo([6.1, -75.3])).toEqual([6.1, -75.3]);
    expect(parDeArreglo([6.1])).toBeNull();
    expect(parDeArreglo([null, null])).toBeNull();
    expect(parDeArreglo(null)).toBeNull();
    expect(parDeArreglo('6,-75')).toBeNull();
  });
});
