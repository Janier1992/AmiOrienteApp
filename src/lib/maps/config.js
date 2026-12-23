/**
 * Configuración del proveedor de mapas.
 *
 * Un solo lugar decide de dónde salen las imágenes del mapa (y la búsqueda de direcciones), para que
 * cambiar de proveedor (MapTiler hoy, un servidor propio en el VPS mañana) no toque las pantallas.
 *
 * Variables de entorno (se definen en Vercel / .env, ver .env.example):
 *  - VITE_MAP_PROVIDER: 'maptiler' | 'osm' | 'google'. Si no se define, se usa MapTiler cuando hay llave y OSM si no.
 *    Con 'google' (y VITE_GOOGLE_MAPS_KEY) las pantallas ya migradas usan Google Maps; las demás siguen con MapTiler/OSM.
 *  - VITE_GOOGLE_MAPS_KEY: llave de Google Maps Platform. Es pública en el navegador: restríngela por sitio web y por API
 *    en Google Cloud. VITE_GOOGLE_MAP_ID: identificador de mapa (Map ID) de Google; sin él se usa «DEMO_MAP_ID» (solo pruebas).
 *  - VITE_MAPTILER_KEY: llave de MapTiler. Es pública en el navegador: restríngela por dominio en el panel de MapTiler.
 *  - VITE_MAPTILER_STYLE: estilo del mapa (por defecto 'streets-v2').
 *  - VITE_MAP_TILES_URL: (opcional) plantilla propia de imágenes, para un servidor de mapas autoalojado en el VPS,
 *    por ejemplo https://mapas.midominio.co/tile/{z}/{x}/{y}.png. Tiene prioridad sobre el proveedor.
 *
 * Nota: las imágenes públicas de OpenStreetMap (tile.openstreetmap.org) solo sirven para pruebas y uso ligero;
 * su política no garantiza uso comercial. Por eso el respaldo 'osm' es solo para desarrollo y pruebas.
 */

const ATRIBUCION_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ATRIBUCION_MAPTILER = '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">MapTiler</a> ' + ATRIBUCION_OSM;

/** Lee las variables de entorno (se puede sobreescribir en pruebas pasando un objeto). */
export function leerEntorno(env = import.meta.env) {
  return {
    proveedor: (env?.VITE_MAP_PROVIDER || '').trim().toLowerCase(),
    llaveMapTiler: (env?.VITE_MAPTILER_KEY || '').trim(),
    estilo: (env?.VITE_MAPTILER_STYLE || 'streets-v2').trim(),
    plantillaPropia: (env?.VITE_MAP_TILES_URL || '').trim(),
    llaveGoogle: (env?.VITE_GOOGLE_MAPS_KEY || '').trim(),
    idMapaGoogle: (env?.VITE_GOOGLE_MAP_ID || '').trim() || 'DEMO_MAP_ID',
  };
}

/** true si hay que usar Google Maps: proveedor 'google' elegido a propósito y llave presente (no cambia nada si falta alguno). */
export function usarGoogleMaps(env) {
  const e = leerEntorno(env);
  return e.proveedor === 'google' && e.llaveGoogle !== '';
}

/** Llave y Map ID de Google (para el cargador del mapa). */
export function configuracionGoogle(env) {
  const e = leerEntorno(env);
  return { llave: e.llaveGoogle, idMapa: e.idMapaGoogle };
}

/** Proveedor efectivo: 'custom' | 'maptiler' | 'osm'. */
export function proveedorActivo(env) {
  const e = leerEntorno(env);
  if (e.plantillaPropia) return 'custom';
  if (e.proveedor === 'osm') return 'osm';
  // Con 'google' las pantallas que aún no migraron siguen usando MapTiler (o OSM si no hay llave).
  if (e.llaveMapTiler && (e.proveedor === '' || e.proveedor === 'maptiler' || e.proveedor === 'google')) return 'maptiler';
  return 'osm';
}

/** Datos para el TileLayer de Leaflet. */
export function configuracionDeMapa(env) {
  const e = leerEntorno(env);
  switch (proveedorActivo(env)) {
    case 'custom':
      return { proveedor: 'custom', url: e.plantillaPropia, attribution: ATRIBUCION_OSM, maxZoom: 19 };
    case 'maptiler':
      return {
        proveedor: 'maptiler',
        url: `https://api.maptiler.com/maps/${encodeURIComponent(e.estilo)}/256/{z}/{x}/{y}.png?key=${encodeURIComponent(e.llaveMapTiler)}`,
        attribution: ATRIBUCION_MAPTILER,
        maxZoom: 20,
      };
    default:
      return { proveedor: 'osm', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: ATRIBUCION_OSM, maxZoom: 19 };
  }
}

/**
 * Imagen de mapa estática de un lugar (para tarjetas que no tienen foto): solo con MapTiler y llave.
 * Devuelve null si no hay proveedor compatible o las coordenadas no son válidas.
 */
export function urlMapaEstatico(lat, lng, { zoom = 16, ancho = 600, alto = 400 } = {}, env) {
  if (proveedorActivo(env) !== 'maptiler') return null;
  if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') return null;
  const la = Number(lat), lo = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  const { llaveMapTiler, estilo } = leerEntorno(env);
  return `https://api.maptiler.com/maps/${encodeURIComponent(estilo)}/static/${lo},${la},${zoom}/${ancho}x${alto}.png?key=${encodeURIComponent(llaveMapTiler)}`;
}
