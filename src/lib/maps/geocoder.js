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

// ---------------------------------------------------------------------------------------------
// Direcciones: de coordenadas a dirección completa y de texto a coordenadas.
// Se usan al pulsar un botón (no al teclear) para respetar los límites de Nominatim.
// ---------------------------------------------------------------------------------------------

const sinPais = (texto) => String(texto || '').replace(/,\s*Colombia\s*$/i, '').trim();

/** Normaliza un resultado de MapTiler: { direccion, lat, lng }. */
export function resultadoDesdeMapTiler(feature) {
  const centro = feature?.center || feature?.geometry?.coordinates;
  if (!Array.isArray(centro) || centro.length < 2) return null;
  const [lng, lat] = centro.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { direccion: sinPais(feature.place_name_es || feature.place_name || feature.text), lat, lng };
}

/** Normaliza un resultado de Nominatim: { direccion, lat, lng }. */
export function resultadoDesdeNominatim(item) {
  const lat = Number(item?.lat);
  const lng = Number(item?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { direccion: sinPais(item.display_name), lat, lng };
}

/**
 * Busca una dirección escrita (solo Colombia). `cerca` ({ lat, lng }) da prioridad a lo que está
 * cerca de la persona. Devuelve hasta 5 resultados `{ direccion, lat, lng }`; si falla, [].
 */
export async function buscarDireccion(texto, { cerca, env, fetchFn = fetch } = {}) {
  const consulta = String(texto || '').trim();
  if (consulta.length < 4) return [];
  if (proveedorActivo(env) === 'maptiler') {
    try {
      const { llaveMapTiler } = leerEntorno(env);
      const proximidad = cerca ? `&proximity=${cerca.lng},${cerca.lat}` : '';
      const res = await fetchFn(`https://api.maptiler.com/geocoding/${encodeURIComponent(consulta)}.json?language=es&country=co&limit=5${proximidad}&key=${encodeURIComponent(llaveMapTiler)}`);
      if (res.ok) {
        const data = await res.json();
        const lista = (Array.isArray(data?.features) ? data.features : []).map(resultadoDesdeMapTiler).filter(Boolean);
        if (lista.length) return lista;
      }
    } catch (error) {
      console.warn('MapTiler no pudo buscar la dirección:', error);
    }
  }
  try {
    const res = await fetchFn(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=co&q=${encodeURIComponent(consulta)}`, { headers: { 'Accept-Language': 'es' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map(resultadoDesdeNominatim).filter(Boolean);
  } catch (error) {
    console.warn('No se pudo buscar la dirección:', error);
    return [];
  }
}

/**
 * Dirección legible de un punto: { direccion, ciudad }. «ciudad» es «Municipio, Departamento».
 * Nunca lanza: si no se puede, devuelve { direccion: '', ciudad: '' }.
 */
export async function direccionDesdeCoordenadas(lat, lng, opciones = {}) {
  const { env, fetchFn = fetch } = opciones;
  const ciudad = (await ciudadDesdeCoordenadas(lat, lng, opciones)) || '';
  let direccion = '';
  try {
    if (proveedorActivo(env) === 'maptiler') {
      const { llaveMapTiler } = leerEntorno(env);
      const res = await fetchFn(`https://api.maptiler.com/geocoding/${lng},${lat}.json?language=es&limit=1&key=${encodeURIComponent(llaveMapTiler)}`);
      if (res.ok) direccion = resultadoDesdeMapTiler((await res.json())?.features?.[0])?.direccion || '';
    }
    if (!direccion) {
      const res = await fetchFn(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { 'Accept-Language': 'es' } });
      if (res.ok) {
        const data = await res.json();
        const a = data?.address || {};
        const via = [a.road, a.house_number].filter(Boolean).join(' ');
        direccion = via ? [via, a.neighbourhood || a.suburb].filter(Boolean).join(', ') : sinPais(data?.display_name);
      }
    }
  } catch (error) {
    console.warn('No se pudo obtener la dirección del punto:', error);
  }
  return { direccion, ciudad };
}
