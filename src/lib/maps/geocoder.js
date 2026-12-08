/**
 * Búsqueda inversa de direcciones: de coordenadas a «Municipio, Departamento».
 * Usa MapTiler cuando hay llave y, si no, Nominatim (solo para pruebas y uso ligero).
 * Nunca lanza: si falla devuelve null y la pantalla conserva su ubicación por defecto.
 */
import { leerEntorno, proveedorActivo } from './config';

/** Interpreta la respuesta de MapTiler (GeoJSON con features y contexto). */
export function etiquetaDesdeMapTiler(data) {
  const features = Array.isArray(data?.features) ? data.features : [];
  if (!features.length) return null;
  const tipos = ['municipality', 'place', 'locality', 'county', 'city', 'town', 'village'];
  const lugar = features.find((f) => (f.place_type || []).some((t) => tipos.includes(t))) || features[0];
  const nombre = lugar?.text || lugar?.properties?.name;
  if (!nombre) return null;
  const contexto = Array.isArray(lugar.context) ? lugar.context : [];
  const region = contexto.find((c) => String(c.id || '').startsWith('region'))?.text
    || features.find((f) => (f.place_type || []).includes('region'))?.text;
  return region && region !== nombre ? `${nombre}, ${region}` : nombre;
}

/** Interpreta la respuesta de Nominatim. */
export function etiquetaDesdeNominatim(data) {
  const a = data?.address || {};
  const lugar = a.city || a.town || a.village || a.municipality || a.county;
  if (!lugar) return null;
  return a.state ? `${lugar}, ${a.state}` : lugar;
}

export async function ciudadDesdeCoordenadas(lat, lon, { env, fetchFn = fetch } = {}) {
  try {
    if (proveedorActivo(env) === 'maptiler') {
      const { llaveMapTiler } = leerEntorno(env);
      const res = await fetchFn(`https://api.maptiler.com/geocoding/${lon},${lat}.json?language=es&limit=5&key=${encodeURIComponent(llaveMapTiler)}`);
      if (!res.ok) return null;
      return etiquetaDesdeMapTiler(await res.json());
    }
    const res = await fetchFn(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=12&addressdetails=1`, { headers: { 'Accept-Language': 'es' } });
    if (!res.ok) return null;
    return etiquetaDesdeNominatim(await res.json());
  } catch (error) {
    console.warn('No se pudo determinar la ubicación legible:', error);
    return null;
  }
}
