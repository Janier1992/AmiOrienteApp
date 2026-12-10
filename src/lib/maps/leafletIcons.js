/**
 * Íconos de los mapas, empaquetados con la app (sin descargas de otros sitios).
 *
 * Antes los marcadores se descargaban de cdnjs, GitHub y flaticon. Si alguno fallaba, o si el empaquetador no
 * resolvía la ruta del ícono por defecto de Leaflet (caso del mapa de turismo), el mapa mostraba un marcador
 * roto. Aquí todos salen de archivos propios.
 */
import L from 'leaflet';
import defaultIcon from 'leaflet/dist/images/marker-icon.png';
import defaultIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import defaultShadow from 'leaflet/dist/images/marker-shadow.png';
import pinBlue from '@/assets/maps/pin-blue.png';
import pinGreen from '@/assets/maps/pin-green.png';
import pinRed from '@/assets/maps/pin-red.png';
import pinShadow from '@/assets/maps/shadow.png';

// Ícono por defecto de <Marker> (turismo y cualquier marcador sin ícono propio).
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: defaultIcon2x, iconUrl: defaultIcon, shadowUrl: defaultShadow });

const pin = (iconUrl) => new L.Icon({
  iconUrl, shadowUrl: pinShadow, iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

/** Negocio (azul), cliente (verde) y domiciliario (rojo). */
export const storeIcon = pin(pinBlue);
export const customerIcon = pin(pinGreen);
export const deliveryPersonIcon = pin(pinRed);
