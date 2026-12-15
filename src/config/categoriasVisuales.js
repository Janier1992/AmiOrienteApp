import { ILUSTRACIONES } from '@/components/ilustraciones/Ilustraciones';

// Fotos reales opcionales: cualquier archivo `src/assets/categorias/<clave>.(webp|jpg|jpeg|png)` se detecta solo.
// Vite las empaqueta con nombre único; sin archivos, el resultado es {} y se usa la ilustración.
const FOTOS = import.meta.glob('/src/assets/categorias/*.{webp,jpg,jpeg,png}', { eager: true, as: 'url' });
const FOTO_POR_CLAVE = Object.fromEntries(
  Object.entries(FOTOS).map(([ruta, url]) => [ruta.split('/').pop().replace(/\.[^.]+$/, ''), url])
);

/**
 * Aspecto de cada categoría (ilustración + colores). Única fuente para el Home, el directorio de servicios,
 * productos y turismo: así una categoría se ve igual en todas partes.
 * Las clases de Tailwind van completas (no se arman con texto) para que el compilador las encuentre.
 */
const VISUALES = {
  restaurante: { nombre: 'Restaurante', tile: 'bg-orange-100 dark:bg-orange-950/50', portada: 'from-orange-100 to-amber-200 dark:from-orange-950 dark:to-amber-900' },
  hotel: { nombre: 'Hotel', tile: 'bg-amber-100 dark:bg-amber-950/50', portada: 'from-amber-100 to-yellow-200 dark:from-amber-950 dark:to-yellow-900' },
  ropa: { nombre: 'Ropa', tile: 'bg-emerald-100 dark:bg-emerald-950/50', portada: 'from-emerald-100 to-green-200 dark:from-emerald-950 dark:to-green-900' },
  farmacia: { nombre: 'Farmacia', tile: 'bg-teal-100 dark:bg-teal-950/50', portada: 'from-teal-100 to-emerald-200 dark:from-teal-950 dark:to-emerald-900' },
  papeleria: { nombre: 'Papelería', tile: 'bg-blue-100 dark:bg-blue-950/50', portada: 'from-blue-100 to-sky-200 dark:from-blue-950 dark:to-sky-900' },
  panaderia: { nombre: 'Panadería', tile: 'bg-yellow-100 dark:bg-yellow-950/50', portada: 'from-yellow-100 to-orange-200 dark:from-yellow-950 dark:to-orange-900' },
  supermercado: { nombre: 'Supermercado', tile: 'bg-rose-100 dark:bg-rose-950/50', portada: 'from-rose-100 to-orange-200 dark:from-rose-950 dark:to-orange-900' },
  cultivador: { nombre: 'Cultivador', tile: 'bg-lime-100 dark:bg-lime-950/50', portada: 'from-lime-100 to-green-200 dark:from-lime-950 dark:to-green-900' },
  veterinaria: { nombre: 'Veterinaria', tile: 'bg-stone-200 dark:bg-stone-800/60', portada: 'from-stone-100 to-amber-200 dark:from-stone-800 dark:to-amber-900' },
  general: { nombre: 'General', tile: 'bg-green-100 dark:bg-green-950/50', portada: 'from-green-100 to-emerald-200 dark:from-green-950 dark:to-emerald-900' },
  sitio: { nombre: 'Sitios de interés', tile: 'bg-orange-100 dark:bg-orange-950/50', portada: 'from-orange-100 to-rose-200 dark:from-orange-950 dark:to-rose-900' },
  naturaleza: { nombre: 'Naturaleza', tile: 'bg-green-100 dark:bg-green-950/50', portada: 'from-sky-100 to-green-200 dark:from-sky-950 dark:to-green-900' },
};

const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Palabras que identifican la categoría. Sirven tanto para los nombres cortos del Home («Ropa», «Farmacia»)
// como para los de la base de datos («Tienda de Ropa / Moda», «Farmacia / Droguería», «Otro Comercio»).
const REGLAS = [
  ['restaurante', /restaur|comida|cocina/],
  ['hotel', /hotel|hospeda|alojam|hostal/],
  ['ropa', /ropa|moda|vestid|boutique/],
  ['farmacia', /farmac|drogu/],
  ['papeleria', /papel|miscelanea|libreria/],
  ['panaderia', /panader|reposter|pasteler/],
  ['supermercado', /supermerc|abarrot|mercado|tienda de barrio/],
  ['cultivador', /cultiv|agro|campo|finca/],
  ['veterinaria', /veterin|mascot/],
  ['sitio', /sitio|interes|cultura|museo|iglesia|parque|historic|plaza/],
  ['naturaleza', /naturale|monta|paisaj|sender|cascada|ecolog|actividad/],
];

/** Clave de categoría visual a partir de cualquier nombre (con respaldo «general»). */
export const claveVisual = (categoria) => {
  const t = sinTildes(categoria);
  const regla = REGLAS.find(([, patron]) => patron.test(t));
  return regla ? regla[0] : 'general';
};

/** { clave, Ilustracion, foto, nombre, tile, portada } de la categoría indicada (foto: url o null). */
export const visualDeCategoria = (categoria) => {
  const clave = claveVisual(categoria);
  return { clave, Ilustracion: ILUSTRACIONES[clave], foto: FOTO_POR_CLAVE[clave] || null, ...VISUALES[clave] };
};
