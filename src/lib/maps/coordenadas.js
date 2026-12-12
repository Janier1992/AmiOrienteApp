/**
 * Coordenada utilizable por el mapa: dos números finitos. Leaflet lanza «Invalid LatLng object»
 * (y la pantalla muestra «Algo salió mal») si recibe undefined, null o texto vacío.
 * @returns {[number, number] | null}
 */
export const parCoordenadas = (lat, lng) => {
  const a = lat === null || lat === '' || lat === undefined ? NaN : Number(lat);
  const b = lng === null || lng === '' || lng === undefined ? NaN : Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
};

/** Igual que parCoordenadas pero desde un arreglo [lat, lng] (o cualquier otra cosa → null). */
export const parDeArreglo = (valor) => (Array.isArray(valor) ? parCoordenadas(valor[0], valor[1]) : null);
