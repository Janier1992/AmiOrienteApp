import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { MapContainer, Marker, Popup } from 'react-leaflet';
import MapTileLayer from '@/components/maps/MapTileLayer';
import { X, Phone, Globe, Star, BedDouble, UtensilsCrossed, MapPin, Navigation, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import HotelBookingForm from './HotelBookingForm';
import { buildWhatsAppUrl } from '@/lib/contact';

const TourismSpotModal = ({ spot, isOpen, onClose }) => {
  const [actionMode, setActionMode] = useState(null); // 'booking' | null

  useEffect(() => {
    setActionMode(null);
  }, [spot]);

  if (!spot) return null;

  // El mapa solo se dibuja con coordenadas reales: sin ellas el marcador quedaría en un punto inventado.
  const tieneCoordenadas = Number.isFinite(Number(spot.latitude)) && Number.isFinite(Number(spot.longitude))
    && spot.latitude !== null && spot.longitude !== null && spot.latitude !== '' && spot.longitude !== '';
  const position = tieneCoordenadas ? [Number(spot.latitude), Number(spot.longitude)] : null;
  const isHotel = spot.category_name === 'Hoteles';
  const isRestaurant = spot.category_name === 'Restaurantes';
  const whatsappUrl = buildWhatsAppUrl(spot.contact_phone, `Hola ${spot.name}, quiero hacer un pedido. Enviado desde AmiOriente.`);

  const handleGoogleMaps = () => {
    // Opens Google Maps Directions in a new tab
    const destination = spot.latitude && spot.longitude
      ? `${spot.latitude},${spot.longitude}`
      : encodeURIComponent(`${spot.name} ${spot.address || ''}`.trim());
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden max-h-[90vh] flex flex-col md:flex-row bg-white">
        {/* Requerido por accesibilidad (lectores de pantalla); el título visible está en la imagen */}
        <DialogTitle className="sr-only">{spot.name}</DialogTitle>
        <DialogDescription className="sr-only">{spot.description || `Información de ${spot.name}`}</DialogDescription>
        
        {/* Left Side: Image & Title */}
        <div className="w-full md:w-5/12 relative h-48 md:h-auto shrink-0 bg-gradient-to-br from-primary/80 to-slate-800">
          {spot.image_urls?.[0] ? (
            <img alt={spot.name} className="h-full w-full object-cover" src={spot.image_urls[0]} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-primary/80 to-slate-800 flex items-center justify-center" role="img" aria-label={spot.name}>
              <MapPin className="h-12 w-12 text-white/70" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent md:bg-gradient-to-r md:from-transparent md:to-black/10"></div>
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <h2 className="text-2xl font-bold leading-tight mb-1">{spot.name}</h2>
            <p className="text-sm opacity-90 truncate flex items-center gap-1">
              <MapPin className="h-3 w-3" /> {spot.address}
            </p>
          </div>
        </div>

        {/* Right Side: Content */}
        <div className="w-full md:w-7/12 p-6 flex flex-col overflow-y-auto">
          <div className="flex justify-between items-start mb-4">
             <div className="flex gap-2 text-sm text-primary font-medium bg-primary/10 px-3 py-1 rounded-full w-fit items-center">
                {isHotel && <BedDouble className="h-4 w-4" />}
                {isRestaurant && <UtensilsCrossed className="h-4 w-4" />}
                {!isHotel && !isRestaurant && <Star className="h-4 w-4" />}
                {spot.category_name || 'Turismo'}
             </div>
             <Button variant="ghost" size="icon" onClick={onClose} className="-mr-2 -mt-2 h-8 w-8 rounded-full">
               <X className="h-4 w-4" />
             </Button>
          </div>

          <p className="text-muted-foreground text-sm leading-relaxed mb-6">
            {spot.description}
          </p>

          <div className="grid grid-cols-2 gap-4 mb-6">
            {spot.contact_phone && (
              <a href={`tel:${spot.contact_phone}`} className="flex items-center gap-2 text-sm text-foreground hover:text-primary transition-colors p-2 rounded border bg-slate-50 hover:bg-slate-100">
                <Phone className="h-4 w-4 text-primary" />
                <span className="truncate">Llamar</span>
              </a>
            )}
            {spot.website && (
              <a href={spot.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-foreground hover:text-primary transition-colors p-2 rounded border bg-slate-50 hover:bg-slate-100">
                <Globe className="h-4 w-4 text-primary" />
                <span className="truncate">Sitio Web</span>
              </a>
            )}
            <Button 
              variant="outline" 
              className="col-span-2 flex items-center justify-center gap-2 text-blue-600 border-blue-200 hover:bg-blue-50"
              onClick={handleGoogleMaps}
            >
              <Navigation className="h-4 w-4" />
              Ver ubicación en Google Maps
            </Button>
          </div>

          {/* Action Buttons */}
          {!actionMode && (
            <div className="flex gap-3 mb-6">
              {isHotel && (
                <Button onClick={() => setActionMode('booking')} className="w-full">
                  <BedDouble className="mr-2 h-4 w-4" />
                  Reservar Ahora
                </Button>
              )}
              {isRestaurant && whatsappUrl && (
                <Button asChild className="w-full">
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Pedir por WhatsApp
                  </a>
                </Button>
              )}
            </div>
          )}

          {/* Interactive Forms */}
          {actionMode === 'booking' && (
             <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="flex justify-between items-center mb-2">
                  <h4 className="font-semibold text-sm">Formulario de Reserva</h4>
                  <Button variant="ghost" size="sm" onClick={() => setActionMode(null)} className="h-6 text-xs text-muted-foreground">Cancelar</Button>
                </div>
                <HotelBookingForm hotelName={spot.name} phone={spot.contact_phone} onClose={() => { setActionMode(null); onClose(); }} />
             </div>
          )}


          {/* Map Section */}
          {!actionMode && (
            <div className="mt-auto pt-4 border-t">
              <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Ubicación</p>
              {position ? (
                <div className="h-48 w-full rounded-lg overflow-hidden border bg-slate-100 relative z-0">
                  <MapContainer center={position} zoom={15} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
                    <MapTileLayer />
                    <Marker position={position}>
                      <Popup>{spot.name}</Popup>
                    </Marker>
                  </MapContainer>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {spot.address ? `${spot.address}. ` : ''}Toca «Ver ubicación en Google Maps» para ver cómo llegar.
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TourismSpotModal;