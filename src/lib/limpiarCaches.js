/**
 * Borra las cachés del navegador que pudieran guardar datos de una persona (pedidos, perfiles…).
 *
 * Versiones anteriores de la app guardaban respuestas de la API en «supabase-api-cache»
 * (service worker). Ya no se hace, pero esos teléfonos todavía la tienen: se vacía al abrir la app
 * y al cerrar sesión, para que en un dispositivo compartido nadie vea datos de otra persona.
 * Nunca lanza: si el navegador no soporta `caches`, no hace nada.
 */
export const CACHES_CON_DATOS = ['supabase-api-cache', 'mioriente-prod-v6'];

export async function limpiarCachesDeDatos(almacen = typeof caches !== 'undefined' ? caches : undefined) {
  if (!almacen || typeof almacen.keys !== 'function') return [];
  try {
    const nombres = await almacen.keys();
    const borrar = nombres.filter((n) => CACHES_CON_DATOS.includes(n));
    await Promise.all(borrar.map((n) => almacen.delete(n)));
    return borrar;
  } catch (error) {
    console.warn('No se pudieron limpiar las cachés del navegador:', error);
    return [];
  }
}
