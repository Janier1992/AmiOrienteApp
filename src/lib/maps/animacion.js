/** Interpolación para mover el pin del domiciliario suavemente entre dos lecturas del GPS. */
export const suavizado = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

/** Punto intermedio entre `desde` y `hasta` ([lat, lng]) con progreso t entre 0 y 1. */
export const interpolar = (desde, hasta, t) => {
  const p = Math.min(1, Math.max(0, t));
  return [desde[0] + (hasta[0] - desde[0]) * p, desde[1] + (hasta[1] - desde[1]) * p];
};
