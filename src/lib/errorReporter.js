/**
 * Registro de errores de la app (piloto).
 *
 * Captura los errores inesperados que ve la persona usuaria —excepciones sin atrapar,
 * promesas rechazadas sin manejar y pantallas que fallan dentro del ErrorBoundary— y los
 * envía a Supabase (`log_client_error`, migración 20261018). El administrador los ve
 * agrupados en su panel. Así nos enteramos de un fallo sin esperar a que alguien llame.
 *
 * Reglas:
 *   - Nunca rompe la app: si el envío falla, se descarta en silencio.
 *   - Privacidad: la ruta va sin parámetros ni fragmento (puede traer tokens) y con los
 *     identificadores reemplazados por «:id»; del mensaje y la traza se quitan correos,
 *     números largos (teléfonos, documentos) y credenciales (JWT, access_token=…). La cuenta la identifica el servidor, no el navegador.
 *   - Límite: el mismo error se envía una vez por sesión, y como máximo 10 por sesión.
 *     El servidor aplica sus propios frenos.
 *   - Ruido: se ignoran los errores de extensiones del navegador y los genéricos sin
 *     información («Script error.», ResizeObserver).
 */

const MAX_POR_SESION = 10;

const RUIDO = [
  /^Script error\.?$/i,
  /ResizeObserver loop/i,
  /^Non-Error promise rejection captured/i,
  /^Rejected$/, // rechazo sin información (p. ej. registro del service worker en navegadores automatizados)
];
const EXTENSIONES = /(chrome|moz|safari(-web)?)-extension:\/\//i;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const CORREO = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
// 8 o más dígitos aunque vengan separados por espacios, puntos o guiones (teléfonos, documentos).
const NUMERO_LARGO = /\+?\d(?:[\s.-]?\d){7,}/g;
// Credenciales que pueden colarse en un mensaje o en una ruta: JWT y parámetros de sesión.
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]*/g;
const PARAMETRO_SECRETO = /\b(access_token|refresh_token|token_hash|token|apikey|api_key|code)=[^&\s#"']+/gi;

/** Quita datos personales evidentes de un texto libre. */
export const limpiarTexto = (texto, max) =>
  String(texto ?? '')
    .replace(JWT, '[token]')
    .replace(PARAMETRO_SECRETO, '$1=[oculto]')
    .replace(CORREO, '[correo]')
    .replace(NUMERO_LARGO, '[número]')
    .slice(0, max);

/**
 * Ruta actual de la app (HashRouter: lo que va después de «#»), sin parámetros y con los
 * identificadores reemplazados, para que el mismo error en distintos pedidos se agrupe.
 */
export const rutaActual = (loc = window.location) => {
  // Se corta en «?» (parámetros) y en un segundo «#»: ahí Supabase puede dejar
  // «#access_token=…» después de la ruta, y eso nunca debe llegar al registro.
  const ruta = (loc.hash || '').replace(/^#/, '').split('?')[0].split('#')[0] || '/';
  return ruta.replace(UUID, ':id').replace(/\/\d+(?=\/|$)/g, '/:id').slice(0, 200);
};

const mensajeDe = (error) => {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};

/**
 * Crea un registrador de errores.
 * @param {Object} opciones
 * @param {(datos: Object) => Promise<unknown>} opciones.enviar - Envía un error al servidor.
 * @param {string} [opciones.version] - Versión publicada de la app.
 * @returns {{ reportar: (error: unknown, origen?: 'error'|'promesa'|'pantalla') => void }}
 */
export const crearRegistradorDeErrores = ({ enviar, version = '' }) => {
  const vistos = new Set();
  let enviados = 0;

  const reportar = (error, origen = 'error') => {
    try {
      const mensaje = limpiarTexto(mensajeDe(error), 500).trim();
      const traza = error instanceof Error ? limpiarTexto(error.stack, 4000) : '';
      if (!mensaje || RUIDO.some((re) => re.test(mensaje)) || EXTENSIONES.test(traza)) return;

      const ruta = rutaActual();
      const clave = `${origen}|${mensaje}|${ruta}`;
      if (vistos.has(clave) || enviados >= MAX_POR_SESION) return;
      vistos.add(clave);
      enviados += 1;

      Promise.resolve(
        enviar({
          p_message: mensaje,
          p_source: origen,
          p_route: ruta,
          p_stack: traza || null,
          p_app_version: version || null,
          p_user_agent: (navigator.userAgent || '').slice(0, 300),
        }),
      ).catch(() => {});
    } catch {
      // El registrador nunca debe causar otro error.
    }
  };

  return { reportar };
};

let registrador = null;

/**
 * Activa la captura global (una sola vez). Se llama desde main.jsx.
 * @param {Parameters<typeof crearRegistradorDeErrores>[0]} opciones
 */
export const iniciarRegistroDeErrores = (opciones) => {
  if (registrador) return registrador;
  registrador = crearRegistradorDeErrores(opciones);
  window.addEventListener('error', (evento) => registrador.reportar(evento.error || evento.message, 'error'));
  window.addEventListener('unhandledrejection', (evento) => registrador.reportar(evento.reason, 'promesa'));
  return registrador;
};

/** Reporta un error atrapado por la app (p. ej. el ErrorBoundary). No hace nada si no se inició. */
export const reportarError = (error, origen = 'pantalla') => {
  registrador?.reportar(error, origen);
};
