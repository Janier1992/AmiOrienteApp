import React, { useState, useEffect, useMemo } from 'react';
import { APIProvider, Map, AdvancedMarker, useMap } from '@vis.gl/react-google-maps';
import { Crosshair, Maximize2, Minimize2, LocateFixed, Store, Home, Bike } from 'lucide-react';
import { configuracionGoogle } from '@/lib/maps/config';
import { parCoordenadas, parDeArreglo } from '@/lib/maps/coordenadas';
import { estadoDelTrayecto, formatearDistancia, minutosEstimados } from '@/lib/maps/distancia';
import { useUbicacionEnVivo } from '@/hooks/use-ubicacion-en-vivo';
import { usePosicionAnimada } from '@/hooks/use-posicion-animada';
import { useRutaGoogle } from '@/hooks/use-ruta-google';
import LineaDeEstado from './LineaDeEstado';

const boton = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border bg-white px-3 text-xs font-medium text-slate-800 shadow hover:bg-slate-50';
const aLiteral = (par) => ({ lat: par[0], lng: par[1] });

const Chincheta = ({ color, children, etiqueta }) => (
  <div role="img" aria-label={etiqueta} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-white shadow-lg ${color}`}>{children}</div>
);

/** Dibuja la ruta por calles como línea sobre el mapa (si no hay ruta, una línea recta punteada hacia el destino). */
const LineaDeRuta = ({ puntos, respaldo }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !window.google?.maps?.Polyline) return undefined;
    const camino = (puntos && puntos.length > 1 ? puntos : respaldo || []).map(aLiteral);
    if (camino.length < 2) return undefined;
    const real = Boolean(puntos && puntos.length > 1);
    const linea = new window.google.maps.Polyline({
      path: camino, map, strokeColor: '#2563eb', strokeOpacity: real ? 0.9 : 0.6, strokeWeight: 5, geodesic: real ? false : true,
      ...(real ? {} : { icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 }, offset: '0', repeat: '14px' }], strokeOpacity: 0 }),
    });
    return () => linea.setMap(null);
  }, [map, puntos, respaldo]);
  return null;
};

/** Encuadre general, «seguir al domiciliario» y ajuste de tamaño al cambiar de pantalla completa. */
const Controlador = ({ puntos, orden, seguir, destinoSeguir }) => {
  const map = useMap();
  const claveS = destinoSeguir ? `${destinoSeguir[0]},${destinoSeguir[1]}` : '';
  useEffect(() => {
    if (!map || puntos.length < 2 || !window.google?.maps?.LatLngBounds) return;
    const limites = new window.google.maps.LatLngBounds();
    puntos.forEach((p) => limites.extend(aLiteral(p)));
    map.fitBounds(limites, 48);
  }, [map, orden]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (map && seguir && destinoSeguir) map.panTo(aLiteral(destinoSeguir));
  }, [map, claveS, seguir]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/**
 * Seguimiento del pedido con Google Maps: negocio, cliente y domiciliario en vivo, ruta por calles y tiempo
 * con tráfico. `alFallar` se llama si Google no carga (llave inválida, sitio no permitido, sin red) para que
 * la pantalla vuelva al mapa anterior.
 */
const OrderTrackingMapGoogle = ({ delivery, alFallar = () => {} }) => {
  const { llave, idMapa } = configuracionGoogle();
  const { ubicacion, conexion } = useUbicacionEnVivo(delivery?.delivery_person_id);
  const [seguir, setSeguir] = useState(true);
  const [orden, setOrden] = useState(0);
  const [grande, setGrande] = useState(false);
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 15000); return () => clearInterval(t); }, []);
  // Google avisa con esta función global cuando la llave no sirve o el sitio no está permitido.
  useEffect(() => { window.gm_authFailure = () => alFallar(); return () => { delete window.gm_authFailure; }; }, [alFallar]);
  useEffect(() => {
    if (!grande) return undefined;
    const alTecla = (e) => { if (e.key === 'Escape') setGrande(false); };
    document.addEventListener('keydown', alTecla);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', alTecla); document.body.style.overflow = anterior; };
  }, [grande]);

  const entrega = parDeArreglo(delivery?.delivery_coords);
  const recogida = parDeArreglo(delivery?.pickup_coords);
  const persona = ubicacion ? parCoordenadas(ubicacion.lat, ubicacion.lng) : null;
  const claveP = persona ? `${persona[0]},${persona[1]}` : '';
  const personaEstable = useMemo(() => persona, [claveP]); // eslint-disable-line react-hooks/exhaustive-deps
  const animada = usePosicionAnimada(personaEstable);
  const puntos = [recogida, entrega, personaEstable].filter(Boolean);
  const yendoAlNegocio = delivery?.status === 'Asignado' && recogida;
  const siguienteDestino = yendoAlNegocio ? recogida : entrega;
  const ruta = useRutaGoogle(personaEstable, siguienteDestino, Boolean(personaEstable && siguienteDestino));
  const trayecto = estadoDelTrayecto({ estado: delivery?.status, posicion: personaEstable, recogida, entrega });

  if (!entrega && !persona) {
    return <div className="text-center text-sm text-muted-foreground">Aún no tenemos la ubicación de tu domiciliario. Aparecerá aquí cuando comience a moverse.</div>;
  }

  const minutosDesdeLectura = ubicacion?.at ? Math.max(0, Math.floor((ahora - new Date(ubicacion.at).getTime()) / 60000)) : null;
  const desactualizada = minutosDesdeLectura !== null && minutosDesdeLectura >= 2;
  const centro = aLiteral(personaEstable || entrega || recogida);
  const pos = animada || personaEstable;
  // Con ruta por calles se usa su distancia y su tiempo con tráfico; si no, la estimación en línea recta.
  const metros = ruta?.metros ?? trayecto?.metros ?? null;
  const minutos = ruta?.segundos ? Math.max(1, Math.round(ruta.segundos / 60)) : (trayecto?.minutos ?? (metros !== null ? minutosEstimados(metros) : null));
  const destinoTexto = yendoAlNegocio ? 'al negocio' : 'a ti';

  return (
    <div className="space-y-2">
      <LineaDeEstado estadoEntrega={delivery?.status} />
      {trayecto && (
        <div className="rounded-lg border bg-primary/5 p-3" aria-live="polite">
          <p className="text-sm font-semibold">{trayecto.texto}</p>
          {metros !== null && (
            <p className="text-xs text-muted-foreground">
              {ruta ? `A ${formatearDistancia(metros)} por calles` : `A unos ${formatearDistancia(metros)} en línea recta`}
              {minutos !== null && !trayecto.cerca ? ` · llega ${destinoTexto} en ≈ ${minutos} min${ruta ? ' (con tráfico)' : ' (aproximado)'}` : ''}
            </p>
          )}
        </div>
      )}
      <div className={grande ? 'fixed inset-0 z-[1000] flex flex-col bg-background p-3' : 'relative'} data-testid="contenedor-mapa">
        <div className={`${grande ? 'min-h-0 flex-1' : 'h-72 md:h-96'} relative w-full overflow-hidden rounded-lg border`}>
          <APIProvider apiKey={llave} language="es" region="CO" onError={() => alFallar()}>
            <Map
              mapId={idMapa}
              defaultCenter={centro}
              defaultZoom={14}
              gestureHandling={grande ? 'greedy' : 'cooperative'}
              disableDefaultUI
              zoomControl
              clickableIcons={false}
              style={{ width: '100%', height: '100%' }}
              onDragstart={() => setSeguir(false)}
            >
              {recogida && (
                <AdvancedMarker position={aLiteral(recogida)} title="Negocio (punto de recogida)">
                  <Chincheta color="bg-blue-600" etiqueta="Negocio"><Store className="h-5 w-5" aria-hidden="true" /></Chincheta>
                </AdvancedMarker>
              )}
              {entrega && (
                <AdvancedMarker position={aLiteral(entrega)} title="Tu ubicación de entrega">
                  <Chincheta color="bg-green-600" etiqueta="Tu ubicación"><Home className="h-5 w-5" aria-hidden="true" /></Chincheta>
                </AdvancedMarker>
              )}
              {pos && (
                <AdvancedMarker position={aLiteral(pos)} title="Tu domiciliario" zIndex={10}>
                  <Chincheta color="bg-red-600" etiqueta="Domiciliario"><Bike className="h-5 w-5" aria-hidden="true" /></Chincheta>
                </AdvancedMarker>
              )}
              <LineaDeRuta puntos={ruta?.puntos} respaldo={pos && siguienteDestino ? [pos, siguienteDestino] : null} />
              <Controlador puntos={puntos} orden={orden} seguir={seguir} destinoSeguir={personaEstable} />
            </Map>
          </APIProvider>
          <span className={`absolute left-2 top-2 z-[5] rounded-full px-2 py-1 text-[11px] font-semibold shadow ${conexion === 'vivo' ? 'bg-green-600 text-white' : 'bg-amber-500 text-white'}`}>
            {conexion === 'vivo' ? 'En vivo' : 'Reconectando…'}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {personaEstable && (
            <button type="button" className={`${boton} ${seguir ? 'border-primary text-primary' : ''}`} onClick={() => setSeguir(true)} aria-pressed={seguir} aria-label="Seguir al domiciliario">
              <LocateFixed className="h-4 w-4" aria-hidden="true" />{seguir ? 'Siguiendo' : 'Seguir'}
            </button>
          )}
          <button type="button" className={boton} onClick={() => setOrden((n) => n + 1)} aria-label="Ver todo el recorrido">
            <Crosshair className="h-4 w-4" aria-hidden="true" />Ver todo
          </button>
          <button type="button" className={boton} onClick={() => setGrande((g) => !g)} aria-label={grande ? 'Cerrar pantalla completa' : 'Mapa en pantalla completa'}>
            {grande ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}{grande ? 'Cerrar' : 'Ampliar'}
          </button>
        </div>
      </div>
      {persona && (
        <p className={`text-xs ${desactualizada ? 'text-amber-700' : 'text-muted-foreground'}`} role="status">
          {minutosDesdeLectura === null ? 'Ubicación del domiciliario en vivo.'
            : desactualizada ? `Última ubicación del domiciliario hace ${minutosDesdeLectura} min. Puede tener la app en segundo plano o sin señal.`
            : 'Ubicación del domiciliario actualizada hace instantes.'}
        </p>
      )}
    </div>
  );
};

export default OrderTrackingMapGoogle;
