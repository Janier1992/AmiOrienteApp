/**
 * Llegada de versiones nuevas a la app instalada (PWA).
 *
 * El navegador solo busca un service worker nuevo cuando la app se abre desde cero, y aun entonces la página
 * ya abierta sigue con el JavaScript viejo hasta la siguiente apertura. Aquí se busca la actualización cuando
 * la persona vuelve a la app (o recupera la red) y, cuando el service worker nuevo toma el control, se recarga
 * sola solo si no interrumpe nada; si está escribiendo o pagando, se avisa con un botón «Actualizar».
 */
import { recargarUnaVez } from '@/lib/recargaPorVersion';

export const MIN_ENTRE_BUSQUEDAS_MS = 5 * 60 * 1000; // a lo sumo una búsqueda cada 5 minutos al volver
export const INTERVALO_BUSQUEDA_MS = 30 * 60 * 1000; // y cada 30 minutos con la app visible

// Pantallas donde recargar por sorpresa haría perder el hilo (pago, registro).
const RUTAS_SENSIBLES = [/checkout/i, /pago-resultado/i, /registro/i, /register/i];

/** true si la persona tiene el cursor dentro de un campo de formulario. */
export const estaEscribiendo = (documento = document) => {
  const el = documento?.activeElement;
  if (!el) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true;
};

/** true si la ruta actual es una de las pantallas donde no se recarga sola. */
export const enRutaSensible = (ubicacion = window.location) =>
  RUTAS_SENSIBLES.some((re) => re.test(`${ubicacion?.hash ?? ''}${ubicacion?.pathname ?? ''}`));

/**
 * Activa la búsqueda y aplicación de versiones nuevas. Todo es inyectable para poder probarlo.
 * @returns {() => void} función que desactiva los escuchas.
 */
export function iniciarActualizacionDeVersion({
  navegador = typeof navigator !== 'undefined' ? navigator : null,
  documento = typeof document !== 'undefined' ? document : null,
  ventana = typeof window !== 'undefined' ? window : null,
  ahora = () => Date.now(),
  recargar = recargarUnaVez,
  notificar = () => {},
} = {}) {
  const contenedor = navegador?.serviceWorker;
  if (!contenedor || !documento || !ventana) return () => {};

  let registro = null;
  let ultimaBusqueda = 0;
  const habiaControlador = Boolean(contenedor.controller); // sin controlador previo es la primera instalación

  const buscar = ({ forzar = false } = {}) => {
    if (!registro) return;
    const t = ahora();
    if (!forzar && t - ultimaBusqueda < MIN_ENTRE_BUSQUEDAS_MS) return;
    ultimaBusqueda = t;
    try {
      Promise.resolve(registro.update()).catch(() => {}); // sin red o servidor caído: se ignora
    } catch {
      /* nada que hacer */
    }
  };

  const alVolver = () => { if (documento.visibilityState === 'visible') buscar(); };
  const alRecuperarRed = () => buscar();
  const alCambiarControlador = () => {
    if (!habiaControlador) return;
    if (estaEscribiendo(documento) || enRutaSensible(ventana.location)) {
      notificar({ alActualizar: () => ventana.location.reload() });
      return;
    }
    recargar();
  };

  documento.addEventListener('visibilitychange', alVolver);
  ventana.addEventListener('online', alRecuperarRed);
  contenedor.addEventListener('controllerchange', alCambiarControlador);
  const temporizador = ventana.setInterval(() => { if (documento.visibilityState === 'visible') buscar({ forzar: true }); }, INTERVALO_BUSQUEDA_MS);

  Promise.resolve(contenedor.ready)
    .then((r) => { registro = r; buscar({ forzar: true }); })
    .catch(() => {});

  return () => {
    documento.removeEventListener('visibilitychange', alVolver);
    ventana.removeEventListener('online', alRecuperarRed);
    contenedor.removeEventListener('controllerchange', alCambiarControlador);
    ventana.clearInterval(temporizador);
  };
}
