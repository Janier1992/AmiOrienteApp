/**
 * Recuerda adónde debe volver una persona después de registrarse o iniciar sesión
 * (por ejemplo, a su compra), incluso si antes debe confirmar su correo y abre el enlace en otra
 * pestaña. Se guarda en el navegador por un tiempo corto y se usa una sola vez.
 */
import { esRutaInternaSegura } from '@/lib/authRoutes';

const CLAVE = 'amio.postAuthRedirect';
export const VIGENCIA_MS = 24 * 60 * 60 * 1000; // 24 horas

export const guardarDestinoPostAuth = (ruta, ahora = Date.now()) => {
  if (!esRutaInternaSegura(ruta)) return;
  try { localStorage.setItem(CLAVE, JSON.stringify({ ruta, hasta: ahora + VIGENCIA_MS })); } catch { /* sin almacenamiento */ }
};

/** Lee el destino guardado (o null si no hay, venció o no es seguro) sin borrarlo. */
export const leerDestinoPostAuth = (ahora = Date.now()) => {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (dato && dato.hasta > ahora && esRutaInternaSegura(dato.ruta)) return dato.ruta;
  } catch { /* dato dañado */ }
  return null;
};

/** Lee el destino guardado y lo borra: solo se usa una vez. */
export const consumirDestinoPostAuth = (ahora = Date.now()) => {
  const ruta = leerDestinoPostAuth(ahora);
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  return ruta;
};
