import { describe, it, expect, vi } from 'vitest';
import { proveedorActivo, configuracionDeMapa, urlMapaEstatico } from '../config';
import { ciudadDesdeCoordenadas, etiquetaDesdeMapTiler, etiquetaDesdeNominatim } from '../geocoder';

describe('proveedor de mapas', () => {
  it('usa OpenStreetMap solo como respaldo cuando no hay llave', () => {
    expect(proveedorActivo({})).toBe('osm');
    expect(configuracionDeMapa({}).url).toContain('tile.openstreetmap.org');
  });
  it('usa MapTiler cuando hay llave', () => {
    const c = configuracionDeMapa({ VITE_MAPTILER_KEY: 'abc 123' });
    expect(c.proveedor).toBe('maptiler');
    expect(c.url).toBe('https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=abc%20123');
    expect(c.attribution).toContain('MapTiler');
    expect(c.attribution).toContain('OpenStreetMap');
  });
  it('respeta el proveedor forzado y el estilo', () => {
    expect(proveedorActivo({ VITE_MAPTILER_KEY: 'k', VITE_MAP_PROVIDER: 'osm' })).toBe('osm');
    expect(configuracionDeMapa({ VITE_MAPTILER_KEY: 'k', VITE_MAPTILER_STYLE: 'basic-v2' }).url).toContain('/maps/basic-v2/');
  });
  it('un servidor propio tiene prioridad', () => {
    const c = configuracionDeMapa({ VITE_MAPTILER_KEY: 'k', VITE_MAP_TILES_URL: 'https://mapas.ejemplo.co/{z}/{x}/{y}.png' });
    expect(c.proveedor).toBe('custom');
    expect(c.url).toBe('https://mapas.ejemplo.co/{z}/{x}/{y}.png');
  });
});

describe('búsqueda inversa de direcciones', () => {
  it('interpreta MapTiler: municipio y departamento', () => {
    const data = { features: [{ text: 'Calle 1', place_type: ['address'] }, { text: 'Marinilla', place_type: ['municipality'], context: [{ id: 'region.1', text: 'Antioquia' }] }] };
    expect(etiquetaDesdeMapTiler(data)).toBe('Marinilla, Antioquia');
    expect(etiquetaDesdeMapTiler({ features: [] })).toBeNull();
  });
  it('interpreta MapTiler cuando viene un solo resultado con sus ancestros en el contexto', () => {
    const data = { features: [{ id: 'address.1', place_type: ['address'], text: 'Calle 30', context: [{ id: 'neighbourhood.2', text: 'Centro' }, { id: 'municipality.3', text: 'Marinilla' }, { id: 'region.4', text: 'Antioquia' }] }] };
    expect(etiquetaDesdeMapTiler(data)).toBe('Marinilla, Antioquia');
    expect(etiquetaDesdeMapTiler({ features: [{ id: 'region.4', place_type: ['region'], text: 'Antioquia' }] })).toBe('Antioquia');
  });
  it('interpreta Nominatim', () => {
    expect(etiquetaDesdeNominatim({ address: { town: 'Marinilla', state: 'Antioquia' } })).toBe('Marinilla, Antioquia');
    expect(etiquetaDesdeNominatim({})).toBeNull();
  });
  it('consulta MapTiler con la llave y devuelve la etiqueta', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ features: [{ text: 'Rionegro', place_type: ['municipality'], context: [{ id: 'region.2', text: 'Antioquia' }] }] }) });
    const r = await ciudadDesdeCoordenadas(6.15, -75.37, { env: { VITE_MAPTILER_KEY: 'k' }, fetchFn });
    expect(r).toBe('Rionegro, Antioquia');
    expect(fetchFn.mock.calls[0][0]).toContain('api.maptiler.com/geocoding/-75.37,6.15.json');
  });
  it('si MapTiler falla, usa Nominatim como respaldo', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ address: { town: 'La Ceja', state: 'Antioquia' } }) });
    const r = await ciudadDesdeCoordenadas(6.03, -75.43, { env: { VITE_MAPTILER_KEY: 'k' }, fetchFn });
    expect(r).toBe('La Ceja, Antioquia');
    expect(fetchFn.mock.calls[1][0]).toContain('nominatim.openstreetmap.org');
  });
  it('no lanza si falla la red o la respuesta', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await ciudadDesdeCoordenadas(1, 2, { env: {}, fetchFn: vi.fn().mockRejectedValue(new Error('x')) })).toBeNull();
    expect(await ciudadDesdeCoordenadas(1, 2, { env: {}, fetchFn: vi.fn().mockResolvedValue({ ok: false }) })).toBeNull();
    warn.mockRestore();
  });
});

describe('mapa estático de un lugar', () => {
  it('arma la imagen con MapTiler (longitud primero) y la llave', () => {
    const u = urlMapaEstatico(6.1766, -75.3373, { zoom: 15, ancho: 400, alto: 300 }, { VITE_MAPTILER_KEY: 'k1' });
    expect(u).toBe('https://api.maptiler.com/maps/streets-v2/static/-75.3373,6.1766,15/400x300.png?key=k1');
  });
  it('no devuelve nada sin MapTiler, con coordenadas vacías o fuera de rango', () => {
    expect(urlMapaEstatico(6.1, -75.3, {}, {})).toBeNull();
    expect(urlMapaEstatico(null, null, {}, { VITE_MAPTILER_KEY: 'k' })).toBeNull();
    expect(urlMapaEstatico(95, -75, {}, { VITE_MAPTILER_KEY: 'k' })).toBeNull();
    expect(urlMapaEstatico(6.1, -75.3, {}, { VITE_MAPTILER_KEY: 'k', VITE_MAP_PROVIDER: 'osm' })).toBeNull();
  });
});

describe('Google Maps (opt-in)', () => {
  it('solo se usa con proveedor «google» elegido y llave; sin eso nada cambia', async () => {
    const { usarGoogleMaps, configuracionGoogle, proveedorActivo } = await import('../config');
    expect(usarGoogleMaps({})).toBe(false);
    expect(usarGoogleMaps({ VITE_GOOGLE_MAPS_KEY: 'k' })).toBe(false);
    expect(usarGoogleMaps({ VITE_MAP_PROVIDER: 'google' })).toBe(false);
    expect(usarGoogleMaps({ VITE_MAP_PROVIDER: 'google', VITE_GOOGLE_MAPS_KEY: 'k' })).toBe(true);
    expect(configuracionGoogle({ VITE_GOOGLE_MAPS_KEY: 'k' })).toEqual({ llave: 'k', idMapa: 'DEMO_MAP_ID' });
    expect(configuracionGoogle({ VITE_GOOGLE_MAPS_KEY: 'k', VITE_GOOGLE_MAP_ID: 'abc' }).idMapa).toBe('abc');
    // las pantallas que aún no migraron conservan MapTiler/OSM
    expect(proveedorActivo({ VITE_MAP_PROVIDER: 'google', VITE_MAPTILER_KEY: 'm' })).toBe('maptiler');
    expect(proveedorActivo({ VITE_MAP_PROVIDER: 'google' })).toBe('osm');
  });
});
