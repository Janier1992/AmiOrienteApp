import { useEffect, useState } from 'react';

/**
 * Mantiene la pantalla encendida mientras `activo` sea verdadero (Screen Wake Lock API).
 *
 * Por qué: la app es una PWA y el navegador pausa el envío de la ubicación cuando la
 * pantalla se apaga. Durante una entrega, el cliente dejaría de ver al domiciliario en
 * el mapa. Mantener la pantalla encendida solo mientras hay una entrega en curso evita
 * ese corte sin gastar batería el resto del tiempo.
 *
 * El navegador suelta el bloqueo cuando la app pasa a segundo plano; por eso se vuelve
 * a pedir al regresar (`visibilitychange`). Si el navegador no lo admite o lo rechaza
 * (p. ej. batería baja), `activo` queda en falso y la pantalla debe avisar a la persona.
 *
 * @param {boolean} activo - Si se debe mantener la pantalla encendida.
 * @returns {{ soportado: boolean, bloqueado: boolean }}
 *   `soportado`: el navegador ofrece la función; `bloqueado`: la pantalla está retenida ahora.
 */
export const useScreenWakeLock = (activo) => {
  const soportado = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    if (!activo || !soportado) {
      setBloqueado(false);
      return undefined;
    }

    let sentinela = null;
    let terminado = false;

    const pedir = async () => {
      if (document.visibilityState !== 'visible' || (sentinela && !sentinela.released)) return;
      try {
        sentinela = await navigator.wakeLock.request('screen');
        if (terminado) {
          sentinela.release().catch(() => {});
          return;
        }
        setBloqueado(true);
        sentinela.addEventListener('release', () => {
          if (!terminado) setBloqueado(false);
        });
      } catch {
        // Rechazado por el sistema (ahorro de energía, permisos): no es un error de la app.
        if (!terminado) setBloqueado(false);
      }
    };

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') pedir();
    };

    pedir();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      terminado = true;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      if (sentinela && !sentinela.released) sentinela.release().catch(() => {});
      setBloqueado(false);
    };
  }, [activo, soportado]);

  return { soportado, bloqueado };
};
