/**
 * Almacenamiento local que nunca lanza.
 *
 * En algunos iPhone (Safari con «Bloquear todas las cookies», modo Aislamiento, navegadores dentro de otras apps)
 * solo LEER `localStorage` lanza un error. Sin esta protección la aplicación se queda en blanco al abrirse.
 * Si el almacenamiento no está disponible, se guarda en memoria durante la sesión: la app funciona igual,
 * solo que no recuerda las preferencias al cerrarse.
 */
const memoria = new Map();

const disponible = () => {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
};

export const almacenLocal = {
  getItem(clave) {
    try {
      if (disponible()) return window.localStorage.getItem(clave);
    } catch { /* pasa a memoria */ }
    return memoria.has(clave) ? memoria.get(clave) : null;
  },
  setItem(clave, valor) {
    try {
      if (disponible()) { window.localStorage.setItem(clave, valor); return; }
    } catch { /* pasa a memoria */ }
    memoria.set(clave, String(valor));
  },
  removeItem(clave) {
    try {
      if (disponible()) window.localStorage.removeItem(clave);
    } catch { /* nada que borrar */ }
    memoria.delete(clave);
  },
};
