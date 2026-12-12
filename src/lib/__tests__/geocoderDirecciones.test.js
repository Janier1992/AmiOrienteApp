import { describe, it, expect, vi } from 'vitest';
import { buscarDireccion, direccionDesdeCoordenadas, resultadoDesdeMapTiler, resultadoDesdeNominatim } from '../maps/geocoder';

const sinLlave = {}; // sin llave de MapTiler → Nominatim
const conLlave = { VITE_MAPTILER_KEY: 'k' };
const respuesta = (cuerpo, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(cuerpo) });

describe('normalizar resultados', () => {
  it('MapTiler: [lng, lat] → {lat, lng} y sin «Colombia» al final', () => {
    expect(resultadoDesdeMapTiler({ center: [-75.37, 6.15], place_name: 'Calle 1 # 2-3, Marinilla, Antioquia, Colombia' }))
      .toEqual({ direccion: 'Calle 1 # 2-3, Marinilla, Antioquia', lat: 6.15, lng: -75.37 });
    expect(resultadoDesdeMapTiler({ center: ['x', 'y'] })).toBeNull();
  });
  it('Nominatim: lat/lon en texto', () => {
    expect(resultadoDesdeNominatim({ lat: '6.15', lon: '-75.37', display_name: 'Vereda X, Colombia' })).toEqual({ direccion: 'Vereda X', lat: 6.15, lng: -75.37 });
    expect(resultadoDesdeNominatim({})).toBeNull();
  });
});

describe('buscarDireccion', () => {
  it('textos muy cortos no consultan', async () => {
    const f = vi.fn();
    expect(await buscarDireccion('ab', { env: sinLlave, fetchFn: f })).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });
  it('con MapTiler restringe a Colombia y usa la cercanía', async () => {
    const f = vi.fn().mockReturnValue(respuesta({ features: [{ center: [-75.37, 6.15], place_name: 'Calle 1, Marinilla, Colombia' }] }));
    const r = await buscarDireccion('Calle 1 Marinilla', { env: conLlave, fetchFn: f, cerca: { lat: 6.1, lng: -75.4 } });
    expect(r).toEqual([{ direccion: 'Calle 1, Marinilla', lat: 6.15, lng: -75.37 }]);
    const url = f.mock.calls[0][0];
    expect(url).toContain('country=co');
    expect(url).toContain('proximity=-75.4,6.1');
  });
  it('sin llave usa Nominatim y solo Colombia', async () => {
    const f = vi.fn().mockReturnValue(respuesta([{ lat: '6.15', lon: '-75.37', display_name: 'Cra 5, Marinilla, Colombia' }]));
    const r = await buscarDireccion('Cra 5 Marinilla', { env: sinLlave, fetchFn: f });
    expect(r[0]).toEqual({ direccion: 'Cra 5, Marinilla', lat: 6.15, lng: -75.37 });
    expect(f.mock.calls[0][0]).toContain('countrycodes=co');
  });
  it('si falla la red devuelve lista vacía (no lanza)', async () => {
    const f = vi.fn().mockRejectedValue(new Error('red'));
    expect(await buscarDireccion('Cra 5 Marinilla', { env: sinLlave, fetchFn: f })).toEqual([]);
  });
});

describe('direccionDesdeCoordenadas', () => {
  it('devuelve dirección y municipio del punto', async () => {
    const f = vi.fn()
      .mockReturnValueOnce(respuesta({ address: { town: 'Marinilla', state: 'Antioquia' } }))
      .mockReturnValueOnce(respuesta({ address: { road: 'Carrera 30', house_number: '28-45', neighbourhood: 'Centro' } }));
    expect(await direccionDesdeCoordenadas(6.15, -75.37, { env: sinLlave, fetchFn: f })).toEqual({ direccion: 'Carrera 30 28-45, Centro', ciudad: 'Marinilla, Antioquia' });
  });
  it('nunca lanza', async () => {
    const f = vi.fn().mockRejectedValue(new Error('red'));
    expect(await direccionDesdeCoordenadas(6.15, -75.37, { env: sinLlave, fetchFn: f })).toEqual({ direccion: '', ciudad: '' });
  });
});
