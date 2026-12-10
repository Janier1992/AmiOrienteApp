/**
 * Búsqueda inversa de direcciones: de coordenadas a «Municipio, Departamento».
 * Usa MapTiler cuando hay llave y, si no, Nominatim (solo para pruebas y uso ligero).
 * Nunca lanza: si falla devuelve null y la pantalla conserva su ubicación por defecto.
 */
import { leerEntorno, proveedorActivo } from './config';

const TIPOS_LUGAR = ['municipality', 'place', 'locality', 'city', 'town', 'village', 'county'];
const tipoDe = (x) => (Array.isArray(x?.place_type) && x.place_type[0]) || String(x?.id || '').split('.')[0];

/**
 * Interpreta la respuesta de MapTiler. Acepta las dos formas posibles: una lista de resultados de distinto
 * nivel (calle, municipio, departamento) o un solo resultado con sus «ancestros» en `context`.
 */
export function etiquetaDesdeMapTiler(data) {
  const features = Array.isArray(data?.features) ? data.features : [];
  if (!features.length) return null;
  const candidatos = [];
  features.forEach((f) => {
    candidatos.push({ tipo: tipoDe(f), texto: f.text || f.properties?.name });
    (Array.isArray(f.context) ? f.context : []).forEach((c) => candidatos.push({ tipo: tipoDe(c), texto: c.text }));
  });
  const lugar = TIPOS_LUGAR.map((t) => candidatos.find((c) => c.tipo === t && c.texto)).find(Boolean);
  const region = candidatos.find((c) => c.tipo === 'region' && c.texto)?.texto;
  if (!lugar) return region || null;
  return region && region !== lugar.texto ? `${lugar.texto}, ${region}` : lugar.texto;
}

/** Interpreta la respuesta de Nominatim. */
export function etiquetaDesdeNominatim(data) {
  const a = data?.address || {};
  const lugar = a.city || a.town || a.village || a.municipality || a.county;
  if (!lugar) return null;
  return a.state ? `${lugar}, ${a.state}` : lugar;
}

export async function ciudadDesdeCoordenadas(lat, lon, { env, fetchFn = fetch } = {}) {
  // 1) MapTiler (si hay llave). Si falla o no reconoce el lugar, se intenta con Nominatim.
  if (proveedorActivo(env) === 'maptiler') {
    try {
      const { llaveMapTiler } = leerEntorno(env);
      const res = await fetchFn(`https://api.maptiler.com/geocoding/${lon},${lat}.json?language=es&limit=1&key=${encodeURIComponent(llaveMapTiler)}`);
      if (res.ok) {
        const etiqueta = etiquetaDesdeMapTiler(await res.json());
        if (etiqueta) return etiqueta;
      }
    } catch (error) {
      console.warn('MapTiler no pudo ubicar al usuario:', error);
    }
  }
  // 2) Nominatim (respaldo y modo de pruebas).
  try {
    const res = await fetchFn(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=12&addressdetails=1`, { headers: { 'Accept-Language': 'es' } });
    if (!res.ok) return null;
    return etiquetaDesdeNominatim(await res.json());
  } catch (error) {
    console.warn('No se pudo determinar la ubicación legible:', error);
    return null;
  }
}
