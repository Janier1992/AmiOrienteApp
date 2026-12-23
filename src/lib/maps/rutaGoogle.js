/**
 * Ruta por calles con la biblioteca de rutas de Google Maps (Maps JavaScript API).
 * Devuelve { puntos: [[lat, lng], ...], metros, segundos } o null si no se pudo calcular: quien la llame debe
 * seguir funcionando sin ruta (línea recta y distancia aproximada).
 */
export async function calcularRutaGoogle(origen, destino, { google = globalThis.google } = {}) {
  try {
    if (!google?.maps?.importLibrary || !origen || !destino) return null;
    const { Route } = await google.maps.importLibrary('routes');
    const { routes } = await Route.computeRoutes({
      origin: { lat: origen[0], lng: origen[1] },
      destination: { lat: destino[0], lng: destino[1] },
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      fields: ['path', 'distanceMeters', 'durationMillis'],
      language: 'es',
      region: 'co',
    });
    const ruta = routes?.[0];
    const camino = ruta?.path;
    if (!ruta || !Array.isArray(camino) || camino.length < 2) return null;
    return {
      puntos: camino.map((p) => [Number(p.lat), Number(p.lng)]),
      metros: Number.isFinite(ruta.distanceMeters) ? ruta.distanceMeters : null,
      segundos: Number.isFinite(ruta.durationMillis) ? Math.round(ruta.durationMillis / 1000) : null,
    };
  } catch (error) {
    console.error('[mapa] no se pudo calcular la ruta:', error?.message || error);
    return null;
  }
}
