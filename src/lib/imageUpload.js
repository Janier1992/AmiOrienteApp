/**
 * Subida de imágenes de productos y logos (bucket «product-images»).
 *
 * Reglas (las mismas que impone la base, migración 20261026):
 *  · Solo JPEG, PNG o WebP; hasta 5 MB.
 *  · Todo va bajo la carpeta del negocio: «<id del negocio>/…». Esa carpeta es la que permite
 *    escribir a su dueño y a su equipo; cualquier otra ruta la rechaza el servidor.
 * Las fotos del celular suelen pesar 3–8 MB: se reducen antes de subir (máx. 1600 px).
 */
export const BUCKET_IMAGENES = 'product-images';
export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGEN_MAX_BYTES = 5 * 1024 * 1024;
const LADO_MAXIMO = 1600;
const UMBRAL_COMPRESION = 800 * 1024; // lo que ya es liviano se sube tal cual

/** Nombre de archivo seguro (solo letras, números, punto, guion y guion bajo). */
export const nombreSeguro = (nombre) =>
  String(nombre ?? 'imagen').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'imagen';

/** Ruta dentro del bucket: «<negocio>/<subcarpeta?>/<marca de tiempo>_<nombre>». */
export function rutaDeImagen(storeId, nombre, subcarpeta = '') {
  if (!storeId) throw new Error('Falta el negocio para guardar la imagen.');
  const carpeta = subcarpeta ? `${subcarpeta.replace(/^\/+|\/+$/g, '')}/` : '';
  return `${storeId}/${carpeta}${Date.now()}_${nombreSeguro(nombre)}`;
}

/** Mensaje de error de validación del archivo, o null si es válido. */
export function validarImagen(archivo) {
  if (!archivo) return 'Selecciona una imagen.';
  if (!TIPOS_IMAGEN.includes(archivo.type)) return 'La imagen debe ser JPG, PNG o WebP.';
  if (archivo.size > IMAGEN_MAX_BYTES * 4) return 'La imagen es demasiado grande (máximo 20 MB).';
  return null;
}

const ESPERA_DECODIFICAR_MS = 8000;

/** Decodifica la imagen; si el navegador tarda demasiado o falla, se rechaza (y se sube la original). */
const cargarImagen = (archivo, espera = ESPERA_DECODIFICAR_MS) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    const limpiar = () => { clearTimeout(reloj); URL.revokeObjectURL(url); };
    const reloj = setTimeout(() => { limpiar(); reject(new Error('La imagen tardó demasiado en leerse.')); }, espera);
    img.onload = () => { limpiar(); resolve(img); };
    img.onerror = () => { limpiar(); reject(new Error('No se pudo leer la imagen.')); };
    img.src = url;
  });

/**
 * Valida y, si pesa mucho, reduce la imagen (JPEG, calidad 0,82, lado máximo 1600 px).
 * Si el navegador no puede comprimir, devuelve el archivo original (el servidor aplica su límite).
 */
export async function prepararImagen(archivo, { esperaMs = ESPERA_DECODIFICAR_MS } = {}) {
  const problema = validarImagen(archivo);
  if (problema) throw new Error(problema);
  if (archivo.size <= UMBRAL_COMPRESION) return archivo;
  try {
    const img = await cargarImagen(archivo, esperaMs);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#ffffff'; // el JPEG no tiene transparencia
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((resolve) => lienzo.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob || blob.size >= archivo.size) return archivo;
    return new File([blob], nombreSeguro(archivo.name).replace(/\.[a-zA-Z0-9]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
}

/** Traduce los errores de Storage a mensajes que entienda quien administra el negocio. */
export function mensajeErrorDeSubida(error) {
  const texto = String(error?.message ?? error ?? '');
  if (/row-level security|violates|unauthorized|not allowed/i.test(texto)) {
    return 'No tienes permiso para subir imágenes a este negocio. Cierra sesión y vuelve a entrar; si sigue igual, avisa a soporte.';
  }
  if (/mime|type/i.test(texto)) return 'Formato no permitido: usa JPG, PNG o WebP.';
  if (/size|exceed|too large|payload/i.test(texto)) return 'La imagen es demasiado pesada (máximo 5 MB).';
  return `No se pudo subir la imagen: ${texto || 'error desconocido'}`;
}

/**
 * Sube una imagen al bucket público y devuelve su URL.
 * @param {object} supabase Cliente de Supabase.
 * @param {File} archivo
 * @param {string} ruta Ruta dentro del bucket (use `rutaDeImagen`).
 */
export async function subirImagenPublica(supabase, archivo, ruta, bucket = BUCKET_IMAGENES) {
  const listo = await prepararImagen(archivo);
  const { error, data } = await supabase.storage.from(bucket).upload(ruta, listo, {
    contentType: listo.type,
    upsert: false,
  });
  if (error) throw new Error(mensajeErrorDeSubida(error));
  const { data: url } = supabase.storage.from(bucket).getPublicUrl(data.path);
  return url.publicUrl;
}

export const BUCKET_PRUEBAS_ENTREGA = 'delivery-proofs';

/** Ruta de la foto de entrega: «<domiciliario>/<pedido>/<marca de tiempo>_<nombre>» (privada, migración 20261027). */
export function rutaDePruebaDeEntrega(userId, orderId, nombre) {
  if (!userId || !orderId) throw new Error('Falta el pedido para guardar la foto.');
  return `${userId}/${orderId}/${Date.now()}_${nombreSeguro(nombre)}`;
}

/**
 * Sube la foto de entrega al bucket PRIVADO y devuelve la ruta guardada (no hay URL pública:
 * es evidencia interna que ve solo el domiciliario y el administrador).
 */
export async function subirPruebaDeEntrega(supabase, archivo, ruta) {
  const listo = await prepararImagen(archivo);
  const { error, data } = await supabase.storage.from(BUCKET_PRUEBAS_ENTREGA).upload(ruta, listo, {
    contentType: listo.type,
    upsert: false,
  });
  if (error) throw new Error(mensajeErrorDeSubida(error));
  return data.path;
}
