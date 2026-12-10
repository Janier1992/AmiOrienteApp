/**
 * Enlaces de los correos de Supabase (confirmar cuenta y recuperar contraseña).
 *
 * La app usa rutas con «#», y Supabase borra ese fragmento en cuanto lee el enlace. Por eso lo que
 * traía la dirección se guarda UNA vez, al arrancar la app (se importa primero en main.jsx), y las
 * pantallas lo consultan después sin depender de lo que quede en la barra de direcciones.
 *
 * Dos formas de enlace:
 *  - clásica: Supabase valida el enlace y vuelve con #access_token=… (o #error=…&error_code=otp_expired).
 *  - con token_hash (recomendada): el correo apunta a la app con ?token_hash=…&type=…, y la app valida con
 *    verifyOtp al pulsar un botón. Así los programas de correo que «abren» los enlaces para revisarlos
 *    no gastan el enlace antes de que la persona lo use.
 */

const parametro = (url, nombre) => {
  const m = new RegExp(`[?&#]${nombre}=([^&#]*)`).exec(url || '');
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
};

/** Qué trae la dirección: token_hash/type (enlace nuevo), tokens ya entregados, o un error de Supabase. */
export function leerEnlaceDeCorreo(url) {
  const codigoError = parametro(url, 'error_code');
  const error = parametro(url, 'error');
  return {
    tokenHash: parametro(url, 'token_hash'),
    tipo: parametro(url, 'type'),
    conTokens: Boolean(parametro(url, 'access_token')),
    error: codigoError || error ? (codigoError === 'otp_expired' ? 'vencido' : 'otro') : null,
  };
}

export const ENLACE_INICIAL = leerEnlaceDeCorreo(typeof window !== 'undefined' ? window.location.href : '');

export const MENSAJE_ENLACE_VENCIDO =
  'El enlace ya se usó o venció. Sirven una sola vez y duran 1 hora; además, algunos programas de correo los abren antes que tú. Pide uno nuevo y ábrelo desde el mismo celular o computador donde vas a usarlo.';
