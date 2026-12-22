import { useEffect, useRef } from 'react';
import { deliveryService } from '@/services/deliveryService';
import { LOCATION_UPDATE_INTERVAL, LOCATION_MIN_INTERVAL_MS, LOCATION_MIN_DISTANCE_M } from '@/lib/constants';
import { debeEnviarUbicacion } from '@/lib/maps/envioDeUbicacion';

/**
 * Envía la ubicación del domiciliario SOLO mientras tiene una entrega en curso.
 *
 * Estar «conectado» no basta: sin pedido asignado no hay a quién mostrarle la posición, y
 * compartirla sería recolectar un dato personal sin necesidad (principio de minimización).
 * Al terminar la entrega, o al desconectarse, se detiene el envío y se libera el GPS.
 *
 * Mientras el domiciliario se mueve se envía como mínimo cada 8 s y al recorrer 15 m o más, para que el
 * cliente vea avanzar el pin; quieto, se renueva cada 60 s (latido). Se usa el seguimiento continuo del GPS
 * (`watchPosition`) en lugar de pedir una lectura nueva por intervalo.
 *
 * Limitación conocida: al ser una PWA, el navegador pausa el envío si la app queda en
 * segundo plano o con la pantalla apagada.
 *
 * @param {Object} opciones
 * @param {string} [opciones.userId] - UUID del domiciliario.
 * @param {boolean} opciones.conectado - Si el domiciliario se marcó como conectado.
 * @param {boolean} opciones.tieneEntregaEnCurso - Si tiene un pedido aceptado sin entregar.
 */
export const useDriverLocationSharing = ({ userId, conectado, tieneEntregaEnCurso }) => {
  const activo = Boolean(userId && conectado && tieneEntregaEnCurso);
  const cancelado = useRef(false);

  useEffect(() => {
    if (!activo || !navigator.geolocation) return undefined;
    cancelado.current = false;
    let ultimo = null; // última posición enviada { pos, t }
    let ultimaLectura = null; // última lectura del GPS (para el latido)
    let enviando = false;

    const enviar = (pos) => {
      if (cancelado.current || enviando) return;
      enviando = true;
      ultimo = { pos, t: Date.now() };
      deliveryService
        .actualizarUbicacion(userId, pos[0], pos[1])
        .catch((error) => console.error('[ubicación] no se pudo enviar:', error))
        .finally(() => { enviando = false; });
    };

    const alLeer = ({ coords }) => {
      if (cancelado.current) return;
      const pos = [coords.latitude, coords.longitude];
      ultimaLectura = pos;
      if (debeEnviarUbicacion({ ultimo, pos, ahora: Date.now(), minMs: LOCATION_MIN_INTERVAL_MS, minMetros: LOCATION_MIN_DISTANCE_M, maxMs: LOCATION_UPDATE_INTERVAL })) enviar(pos);
    };

    const idVigilancia = navigator.geolocation.watchPosition(
      alLeer,
      (error) => console.error('[ubicación] no se pudo obtener:', error),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    // Latido: si el GPS no avisa porque está quieto, se renueva la última posición conocida.
    const latido = setInterval(() => {
      if (ultimaLectura && (!ultimo || Date.now() - ultimo.t >= LOCATION_UPDATE_INTERVAL)) enviar(ultimaLectura);
    }, LOCATION_UPDATE_INTERVAL);

    return () => {
      cancelado.current = true;
      navigator.geolocation.clearWatch(idVigilancia);
      clearInterval(latido);
    };
  }, [activo, userId]);
};
