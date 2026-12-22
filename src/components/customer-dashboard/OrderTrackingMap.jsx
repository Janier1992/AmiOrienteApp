import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MapContainer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import MapTileLayer from '@/components/maps/MapTileLayer';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Maximize2, Minimize2, LocateFixed } from 'lucide-react';
import { storeIcon, customerIcon, deliveryPersonIcon } from '@/lib/maps/leafletIcons';
import { parCoordenadas, parDeArreglo } from '@/lib/maps/coordenadas';
import { estadoDelTrayecto, formatearDistancia } from '@/lib/maps/distancia';
import { useUbicacionEnVivo } from '@/hooks/use-ubicacion-en-vivo';
import { usePosicionAnimada } from '@/hooks/use-posicion-animada';

const boton = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border bg-white px-3 text-xs font-medium text-slate-800 shadow hover:bg-slate-50';

/** Encuadra todos los puntos al abrir y cada vez que se pulsa «Ver todo». */
const Encuadre = ({ puntos, orden }) => {
  const map = useMap();
  useEffect(() => {
    if (puntos.length >= 2) map.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 17 });
  }, [orden]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/** Con «Seguir» activo el mapa acompaña al domiciliario; al arrastrar el mapa se pausa. */
const Seguidor = ({ destino, seguir, alArrastrar }) => {
  const map = useMap();
  useMapEvents({ dragstart: alArrastrar });
  const primera = useRef(true);
  const clave = destino ? `${destino[0]},${destino[1]}` : '';
  useEffect(() => {
    if (!destino) return;
    if (primera.current) { primera.current = false; return; } // la primera vez manda el encuadre general
    if (seguir) map.panTo(destino, { animate: true, duration: 1.2 });
  }, [clave, seguir]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/** La rueda del ratón solo hace zoom después de tocar el mapa (así no atrapa el desplazamiento de la página). */
const RuedaConToque = () => {
  const map = useMap();
  useMapEvents({
    click: () => map.scrollWheelZoom?.enable(),
    mouseout: () => map.scrollWheelZoom?.disable(),
  });
  return null;
};

/** Recalcula el tamaño del mapa cuando pasa de normal a pantalla completa y viceversa. */
const AjustarTamano = ({ grande }) => {
  const map = useMap();
  useEffect(() => { const t = setTimeout(() => map.invalidateSize(), 60); return () => clearTimeout(t); }, [grande]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

const OrderTrackingMap = ({ delivery }) => {
  const { ubicacion, conexion } = useUbicacionEnVivo(delivery?.delivery_person_id);
  const [ahora, setAhora] = useState(Date.now());
  const [seguir, setSeguir] = useState(true);
  const [ordenEncuadre, setOrdenEncuadre] = useState(0);
  const [grande, setGrande] = useState(false);
  // Se recalcula cada 15 s para que «hace N min» siga siendo cierto sin que llegue un dato nuevo.
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 15000); return () => clearInterval(t); }, []);

  // Pantalla completa: se cierra con Escape y no deja desplazar la página de fondo.
  useEffect(() => {
    if (!grande) return undefined;
    const alTecla = (e) => { if (e.key === 'Escape') setGrande(false); };
    document.addEventListener('keydown', alTecla);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', alTecla); document.body.style.overflow = anterior; };
  }, [grande]);

  const deliveryPosition = parDeArreglo(delivery?.delivery_coords);
  const pickupPosition = parDeArreglo(delivery?.pickup_coords);
  const personPosition = ubicacion ? parCoordenadas(ubicacion.lat, ubicacion.lng) : null;
  const personKey = personPosition ? `${personPosition[0]},${personPosition[1]}` : '';
  const personStable = useMemo(() => personPosition, [personKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const animada = usePosicionAnimada(personStable);
  const puntos = [pickupPosition, deliveryPosition, personStable].filter(Boolean);
  const trayecto = estadoDelTrayecto({ estado: delivery?.status, posicion: personStable, recogida: pickupPosition, entrega: deliveryPosition });

  // Basta con saber dónde va el domiciliario o dónde se entrega; la recogida es opcional.
  if (!deliveryPosition && !personPosition) {
    return <div className="text-center text-sm text-muted-foreground">Aún no tenemos la ubicación de tu domiciliario. Aparecerá aquí cuando comience a moverse.</div>;
  }

  const minutos = ubicacion?.at ? Math.max(0, Math.floor((ahora - new Date(ubicacion.at).getTime()) / 60000)) : null;
  const desactualizada = minutos !== null && minutos >= 2;
  const centro = personStable || deliveryPosition;
  const pos = animada || personStable;
  const ruta = pos && deliveryPosition ? [pos, deliveryPosition] : [];

  return (
    <div className="space-y-2">
      {trayecto && (
        <div className="rounded-lg border bg-primary/5 p-3" aria-live="polite">
          <p className="text-sm font-semibold">{trayecto.texto}</p>
          {trayecto.metros !== null && (
            <p className="text-xs text-muted-foreground">
              A unos {formatearDistancia(trayecto.metros)} en línea recta
              {trayecto.minutos !== null && !trayecto.cerca ? ` · llega ${trayecto.destino === 'negocio' ? 'al negocio' : 'a ti'} en ≈ ${trayecto.minutos} min (aproximado)` : ''}
            </p>
          )}
        </div>
      )}
      <div className={grande ? 'fixed inset-0 z-[1000] flex flex-col bg-background p-3' : 'relative'} data-testid="contenedor-mapa">
        <div className={`${grande ? 'min-h-0 flex-1' : 'h-72 md:h-96'} relative w-full overflow-hidden rounded-lg border`}>
          <MapContainer center={centro} zoom={14} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
            <MapTileLayer />
            {pickupPosition && (
              <Marker position={pickupPosition} icon={storeIcon}>
                <Popup>Punto de recogida (negocio)</Popup>
              </Marker>
            )}
            {deliveryPosition && (
              <Marker position={deliveryPosition} icon={customerIcon}>
                <Popup>Tu ubicación de entrega</Popup>
              </Marker>
            )}
            {pos && (
              <Marker position={pos} icon={deliveryPersonIcon}>
                <Popup>Tu domiciliario</Popup>
              </Marker>
            )}
            {ruta.length > 0 && <Polyline pathOptions={{ color: '#2563eb', dashArray: '6 8', weight: 4 }} positions={ruta} />}
            <Encuadre puntos={puntos} orden={ordenEncuadre} />
            <Seguidor destino={personStable} seguir={seguir} alArrastrar={() => setSeguir(false)} />
            <RuedaConToque />
            <AjustarTamano grande={grande} />
          </MapContainer>
          <span className={`absolute bottom-7 left-2 z-[500] rounded-full px-2 py-1 text-[11px] font-semibold shadow ${conexion === 'vivo' ? 'bg-green-600 text-white' : 'bg-amber-500 text-white'}`}>
            {conexion === 'vivo' ? 'En vivo' : 'Reconectando…'}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
            {personStable && (
              <button type="button" className={`${boton} ${seguir ? 'border-primary text-primary' : ''}`} onClick={() => setSeguir(true)} aria-pressed={seguir} aria-label="Seguir al domiciliario">
                <LocateFixed className="h-4 w-4" aria-hidden="true" />{seguir ? 'Siguiendo' : 'Seguir'}
              </button>
            )}
            <button type="button" className={boton} onClick={() => { setOrdenEncuadre((n) => n + 1); }} aria-label="Ver todo el recorrido">
              <Crosshair className="h-4 w-4" aria-hidden="true" />Ver todo
            </button>
            <button type="button" className={boton} onClick={() => setGrande((g) => !g)} aria-label={grande ? 'Cerrar pantalla completa' : 'Mapa en pantalla completa'}>
              {grande ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}{grande ? 'Cerrar' : 'Ampliar'}
            </button>
          </div>
      </div>
      {personPosition && (
        <p className={`text-xs ${desactualizada ? 'text-amber-700' : 'text-muted-foreground'}`} role="status">
          {minutos === null ? 'Ubicación del domiciliario en vivo.'
            : desactualizada ? `Última ubicación del domiciliario hace ${minutos} min. Puede tener la app en segundo plano o sin señal.`
            : 'Ubicación del domiciliario actualizada hace instantes.'}
        </p>
      )}
    </div>
  );
};

export default OrderTrackingMap;
