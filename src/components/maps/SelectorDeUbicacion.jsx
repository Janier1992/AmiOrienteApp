import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { Crosshair, Loader2, Search, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import MapTileLayer from '@/components/maps/MapTileLayer';
import { customerIcon } from '@/lib/maps/leafletIcons';
import { buscarDireccion, direccionDesdeCoordenadas } from '@/lib/maps/geocoder';
import { dentroDeColombia, redondearCoordenada } from '@/lib/checkout';

// Centro de partida del mapa cuando todavía no hay punto (Oriente Antioqueño). Es solo la vista inicial:
// NO se guarda ni se muestra como si fuera la dirección de la persona.
const VISTA_INICIAL = [6.1503, -75.3737];

const Recentrar = ({ punto }) => {
  const map = useMap();
  useEffect(() => { if (punto) map.setView([punto.lat, punto.lng], Math.max(map.getZoom(), 17)); }, [map, punto]);
  return null;
};
const ClicEnMapa = ({ alElegir }) => {
  useMapEvents({ click: (e) => alElegir(e.latlng.lat, e.latlng.lng) });
  return null;
};

/**
 * Elige el punto real de una dirección: con el GPS del aparato, buscando la dirección escrita, tocando el
 * mapa o arrastrando el marcador. Al cambiar el punto devuelve la dirección y el municipio de ESE punto.
 *
 * @param {{lat:number,lng:number}|null} value Punto actual.
 * @param {(v:{lat:number,lng:number,direccion:string,ciudad:string,precision:number|null})=>void} onChange
 * @param {string} [textoDeBusqueda] Dirección escrita por la persona, para «Buscar en el mapa».
 */
const SelectorDeUbicacion = ({ value, onChange, textoDeBusqueda = '', alto = 'h-60' }) => {
  const [buscando, setBuscando] = useState(false);
  const [ubicando, setUbicando] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [precision, setPrecision] = useState(null);
  const [busqueda, setBusqueda] = useState(textoDeBusqueda);
  const ultimoTexto = useRef(textoDeBusqueda);

  // Si la dirección de arriba cambia, se ofrece buscarla (sin consultar sola: respeta los límites del servicio).
  useEffect(() => {
    if (textoDeBusqueda !== ultimoTexto.current) { ultimoTexto.current = textoDeBusqueda; setBusqueda(textoDeBusqueda); }
  }, [textoDeBusqueda]);

  const elegir = useCallback(async (lat, lng, precisionM = null) => {
    const la = redondearCoordenada(lat);
    const lo = redondearCoordenada(lng);
    if (!dentroDeColombia(la, lo)) { setMensaje('Ese punto queda fuera de Colombia. Elige otro.'); return; }
    setMensaje('');
    setPrecision(precisionM);
    setResultados([]);
    onChange({ lat: la, lng: lo, direccion: '', ciudad: '', precision: precisionM });
    const { direccion, ciudad } = await direccionDesdeCoordenadas(la, lo);
    onChange({ lat: la, lng: lo, direccion, ciudad, precision: precisionM });
  }, [onChange]);

  const usarMiUbicacion = () => {
    if (!navigator.geolocation) { setMensaje('Tu dispositivo no permite compartir la ubicación. Busca la dirección o toca el mapa.'); return; }
    setUbicando(true);
    setMensaje('');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUbicando(false); elegir(pos.coords.latitude, pos.coords.longitude, Math.round(pos.coords.accuracy || 0)); },
      (err) => {
        setUbicando(false);
        setMensaje(err?.code === 1
          ? 'Permiso de ubicación denegado. Actívalo en los ajustes del navegador o busca la dirección en el mapa.'
          : 'No pudimos obtener tu ubicación. Intenta al aire libre o busca la dirección en el mapa.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const buscar = async () => {
    setBuscando(true);
    setMensaje('');
    const lista = await buscarDireccion(busqueda, { cerca: value || undefined });
    setBuscando(false);
    setResultados(lista);
    if (!lista.length) setMensaje('No encontramos esa dirección. Toca el mapa o usa tu ubicación actual.');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={usarMiUbicacion} disabled={ubicando}>
          {ubicando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Crosshair className="mr-2 h-4 w-4" aria-hidden="true" />}
          {value ? 'Actualizar con mi ubicación' : 'Usar mi ubicación actual'}
        </Button>
        <div className="flex flex-1 gap-2">
          <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar dirección en el mapa" aria-label="Buscar dirección en el mapa"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } }} />
          <Button type="button" variant="secondary" onClick={buscar} disabled={buscando || busqueda.trim().length < 4} aria-label="Buscar en el mapa">
            {buscando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {resultados.length > 0 && (
        <ul className="rounded-md border bg-card text-sm" aria-label="Resultados de la búsqueda">
          {resultados.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-accent" onClick={() => elegir(r.lat, r.lng)}>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {r.direccion}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={`${alto} w-full overflow-hidden rounded-lg border`}>
        <MapContainer center={value ? [value.lat, value.lng] : VISTA_INICIAL} zoom={value ? 17 : 12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
          <MapTileLayer />
          <ClicEnMapa alElegir={(lat, lng) => elegir(lat, lng)} />
          <Recentrar punto={value} />
          {value && (
            <Marker position={[value.lat, value.lng]} icon={customerIcon} draggable
              eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); elegir(p.lat, p.lng); } }} />
          )}
        </MapContainer>
      </div>

      {value ? (
        <p className="text-xs text-muted-foreground">
          Punto marcado{precision ? ` (±${precision} m)` : ''}. Si no es exacto, arrastra el marcador o toca el mapa donde está tu puerta.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">Aún no hay un punto marcado: usa tu ubicación, busca la dirección o toca el mapa.</p>
      )}
      {mensaje && <p className="text-sm text-destructive" role="alert">{mensaje}</p>}
    </div>
  );
};

export default SelectorDeUbicacion;
