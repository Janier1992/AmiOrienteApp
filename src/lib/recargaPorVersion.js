/**
 * Recuperación automática cuando el teléfono tiene una versión vieja de la app.
 *
 * Cada despliegue cambia el nombre de los archivos («chunks») que se cargan por pantalla. Un teléfono
 * que aún tiene la versión anterior intenta cargar un archivo que ya no existe y la pantalla falla
 * («Failed to fetch dynamically imported module»). La solución es volver a cargar la app UNA vez
 * para traer la versión nueva; si aun así falla, se muestra el error normal (sin bucles).
 */
const CLAVE = 'amio.recarga.version';
const VENTANA_MS = 60 * 1000; // no recargar de nuevo si ya se hizo hace menos de un minuto

const PATRONES_DE_CARGA = [
  /dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /chunkloaderror/i,
  /loading chunk [\w-]+ failed/i,
  /loading css chunk/i,
  /unable to preload css/i,
];

/** true si el error es de carga de archivos de la app (versión vieja o red caída), no de lógica. */
export const esErrorDeCarga = (error) => {
  const texto = `${error?.name ?? ''} ${error?.message ?? error ?? ''}`;
  return PATRONES_DE_CARGA.some((re) => re.test(texto));
};

const almacen = () => {
  try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; }
};

/**
 * Recarga la página una sola vez por minuto. Devuelve true si disparó la recarga.
 * Sin almacenamiento disponible no recarga (evita un posible bucle).
 */
export const recargarUnaVez = ({
  storage = almacen(),
  ahora = Date.now(),
  recargar = () => window.location.reload(),
} = {}) => {
  if (!storage) return false;
  try {
    const ultima = Number(storage.getItem(CLAVE)) || 0;
    if (ahora - ultima < VENTANA_MS) return false;
    storage.setItem(CLAVE, String(ahora));
  } catch {
    return false;
  }
  recargar();
  return true;
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Ejecuta un `import()` dinámico con reintentos. Si sigue fallando por carga de archivos, recarga la
 * app una vez (trae la versión nueva); la promesa queda pendiente mientras la página se recarga.
 */
export async function importarConReintento(importar, { intentos = 2, pausaMs = 600, recargar = recargarUnaVez } = {}) {
  let ultimoError;
  for (let i = 0; i <= intentos; i += 1) {
    try {
      return await importar();
    } catch (error) {
      ultimoError = error;
      if (!esErrorDeCarga(error)) throw error;
      if (i < intentos) await esperar(pausaMs * (i + 1));
    }
  }
  if (recargar()) return new Promise(() => {}); // la página se está recargando
  throw ultimoError;
}
