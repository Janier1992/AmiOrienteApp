/**
 * Distingue «la persona pulsó Cerrar sesión» de «no hay sesión» (enlace directo, sesión vencida).
 *
 * Al cerrar sesión, `user` pasa a null mientras el panel sigue montado un instante. Las guardas de
 * los paneles mandaban entonces a la pantalla de login y ese destino pisaba a la página principal.
 * Con esta marca, el panel no redirige al login si el cierre fue voluntario y reciente.
 */
let ultimoCierre = 0;

export const marcarCierreDeSesion = (ahora = Date.now()) => {
  ultimoCierre = ahora;
};

export const cierreDeSesionReciente = (ventanaMs = 4000, ahora = Date.now()) =>
  ahora - ultimoCierre < ventanaMs;

/** Solo para pruebas. */
export const reiniciarCierreDeSesion = () => {
  ultimoCierre = 0;
};
