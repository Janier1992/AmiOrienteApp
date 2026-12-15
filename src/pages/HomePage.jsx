
import { ciudadDesdeCoordenadas } from '@/lib/maps/geocoder';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import marinillaPhoto from '@/assets/marinilla.jpg';
import { Helmet } from 'react-helmet';
import {
  Search, MapPin, Star, Store, Loader2, User, Truck, ArrowRight
} from 'lucide-react';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { toast } from '@/components/ui/use-toast';
import { customerService } from '@/services/customerService';
import { SERVICE_CATEGORIES_LIST } from '@/data/sample-data';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import ImagenDeCategoria from '@/components/ilustraciones/ImagenDeCategoria';
import { estadoDeHorario } from '@/lib/horarioDeAtencion';
import PortadaIlustrada from '@/components/ilustraciones/PortadaIlustrada';

// Mismo set de categorías que filtra StoresPage (stores.category real); el aspecto de cada una vive en
// src/config/categoriasVisuales.js (ilustración propia y color).
const CategoryTile = ({ name }) => {
  const { tile, foto } = visualDeCategoria(name);
  return (
    <Link
      to={`/servicios?categoria=${encodeURIComponent(name)}`}
      className="flex min-h-[44px] flex-col items-center gap-2 group"
    >
      <div className={`h-16 w-16 overflow-hidden rounded-2xl ${tile} flex items-center justify-center shadow-md ring-1 ring-black/5 transition-transform group-hover:-translate-y-0.5 group-active:scale-95 ${foto ? '' : 'bg-gradient-to-b from-white/50 to-transparent'}`}>
        <ImagenDeCategoria categoria={name} ilustracionClassName="h-12 w-12 drop-shadow-sm" />
      </div>
      <span className="text-xs font-medium text-foreground text-center leading-tight">{name}</span>
    </Link>
  );
};

const EstadoDeHorario = ({ horario }) => {
  const estado = estadoDeHorario(horario);
  if (!estado) return null; // solo se muestra cuando el horario permite saberlo con certeza
  const abierto = estado === 'abierto';
  return (
    <span className={`absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm ${abierto ? 'bg-green-600 text-white' : 'bg-slate-700/90 text-white'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${abierto ? 'bg-green-200' : 'bg-slate-300'}`} aria-hidden="true" />
      {abierto ? 'Abierto' : 'Cerrado'}
    </span>
  );
};

const TarjetaEsqueleto = () => (
  <div className="flex-shrink-0 w-44 rounded-2xl border border-border bg-card overflow-hidden animate-pulse" aria-hidden="true">
    <div className="h-24 bg-muted" />
    <div className="p-3 space-y-2"><div className="h-3 w-3/4 rounded bg-muted" /><div className="h-2.5 w-1/2 rounded bg-muted" /></div>
  </div>
);

const StoreCard = ({ store }) => (
  <Link
    to={`/productos?tienda=${store.id}`}
    className="flex-shrink-0 w-44 rounded-2xl border border-border bg-card overflow-hidden transition-shadow hover:shadow-md"
  >
    <div className="h-24 bg-muted relative">
      {store.logo_url ? (
        <img src={store.logo_url} alt={store.name} className="w-full h-full object-cover" />
      ) : (
        <PortadaIlustrada categoria={store.category} etiqueta={`${store.name} (sin foto)`} marcaReferencia tamano="h-14 w-14" />
      )}
      <EstadoDeHorario horario={store.hours} />
      {store.star_rating && (
        <span className="absolute bottom-2 left-2 bg-white rounded-full px-2 py-0.5 text-[11px] font-bold text-amber-600 flex items-center gap-1">
          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
          {store.star_rating}
        </span>
      )}
    </div>
    <div className="p-3">
      <p className="text-sm font-semibold truncate">{store.name}</p>
      <p className="text-xs text-muted-foreground truncate">{store.category || 'Comercio local'}</p>
    </div>
  </Link>
);

const ROLES = [
  {
    icon: User,
    title: 'Clientes',
    description: 'Pide de tus negocios favoritos.',
    link: '/cliente/registro',
  },
  {
    icon: Store,
    title: 'Negocios',
    description: 'Vende y crece en tu región.',
    link: '/servicios/registro',
  },
  {
    icon: Truck,
    title: 'Domiciliarios',
    description: 'Entrega y genera ingresos.',
    link: '/domiciliario/registro',
  },
];

const RoleCard = ({ icon: Icon, title, description, link }) => (
  <Link
    to={link}
    className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
  >
    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
      <Icon className="h-5 w-5 text-primary" />
    </div>
    <div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
    </div>
    <span className="text-xs font-semibold text-primary flex items-center gap-1 mt-auto">
      Comenzar <ArrowRight className="h-3 w-3" />
    </span>
  </Link>
);

const DEFAULT_LOCATION = 'Marinilla, Antioquia';

const HomePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [nearbyStores, setNearbyStores] = useState([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [locationLabel, setLocationLabel] = useState(DEFAULT_LOCATION);
  const [locatingUser, setLocatingUser] = useState(false);

  const firstName = user?.user_metadata?.full_name?.split(' ')[0];

  useEffect(() => {
    const loadNearby = async () => {
      setLoadingStores(true);
      try {
        const { data } = await customerService.getStores({ page: 1, limit: 8 });
        setNearbyStores(data || []);
      } catch {
        // El error ya se registra en el servicio; el Home simplemente no muestra el bloque.
        setNearbyStores([]);
      } finally {
        setLoadingStores(false);
      }
    };
    loadNearby();
  }, []);

  // Geolocalización real del navegador + geocodificación inversa (MapTiler o, de respaldo, Nominatim)
  // para mostrar la ubicación real de quien abre la app. Si no hay permiso o falla, se queda en el
  // municipio base de la plataforma — nunca se inventa un lugar — y se avisa para poder reintentar.
  const [ubicacionEstado, setUbicacionEstado] = useState('buscando'); // buscando | ok | denegada | error

  const detectarUbicacion = React.useCallback((manual = false) => {
    if (!navigator.geolocation) { setUbicacionEstado('error'); return; }
    setLocatingUser(true);
    setUbicacionEstado('buscando');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const etiqueta = await ciudadDesdeCoordenadas(latitude, longitude);
          if (etiqueta) { setLocationLabel(etiqueta); setUbicacionEstado('ok'); }
          else setUbicacionEstado('error');
        } catch (error) {
          console.warn('No se pudo determinar la ubicación legible:', error);
          setUbicacionEstado('error');
        } finally {
          setLocatingUser(false);
        }
      },
      (err) => {
        setLocatingUser(false);
        const denegada = err?.code === 1;
        setUbicacionEstado(denegada ? 'denegada' : 'error');
        if (manual) {
          toast({
            title: denegada ? 'La ubicación está bloqueada' : 'No pudimos obtener tu ubicación',
            description: denegada
              ? 'Actívala en los permisos del sitio de tu navegador (candado junto a la dirección) y vuelve a tocar.'
              : 'Revisa que el GPS esté encendido y vuelve a intentarlo.',
            variant: 'destructive',
          });
        }
      },
      { timeout: 15000, maximumAge: 300000, enableHighAccuracy: false }
    );
  }, []);

  useEffect(() => { detectarUbicacion(false); }, [detectarUbicacion]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate(`/productos${searchTerm.trim() ? `?buscar=${encodeURIComponent(searchTerm.trim())}` : ''}`);
  };

  return (
    <>
      <Helmet>
        <title>AmiOriente - Tu Conexión con el Oriente Antioqueño</title>
        <meta name="description" content="Restaurantes, mercados, farmacias, turismo y comercio local del Oriente Antioqueño, todo en un solo lugar." />
      </Helmet>

      {/* La foto de Marinilla es el fondo de toda la página (viene del <body>,
          ver index.css; App.jsx deja este contenedor transparente). Arriba se ve
          completa y sin filtro; el contenido va en una "hoja" semitransparente
          que sube sobre ella para que el texto siempre se lea. */}
      <div className="min-h-screen flex flex-col">
        {/* Capa fija a pantalla completa: la foto cubre cualquier tamaño (celular,
            tableta, laptop, monitor ancho) sin depender de background-attachment. */}
        <img
          src={marinillaPhoto}
          alt=""
          aria-hidden="true"
          fetchpriority="high"
          decoding="async"
          className="fixed inset-0 -z-10 h-full w-full object-cover object-[55%_50%] select-none pointer-events-none"
        />
        <div className="pt-8 pb-28 sm:pt-12 sm:pb-40">
          <div className="max-w-5xl mx-auto px-5 sm:px-6">
            {/* Tarjeta casi invisible: apenas un velo verde muy tenue para que la
                foto de Marinilla sea la protagonista; el texto es blanco fijo con sombra doble (no depende
                del tema) y es lo que asegura la lectura. */}
            <div className="relative overflow-hidden rounded-3xl bg-primary/10 backdrop-blur-[2px] ring-1 ring-white/25 p-5 text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.7),0_2px_12px_rgba(0,0,0,0.5)]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/20" aria-hidden="true" />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => detectarUbicacion(true)}
                  className="flex min-h-[44px] items-center gap-1.5 text-sm font-semibold mb-1 text-left"
                  aria-label={ubicacionEstado === 'ok' ? `Tu ubicación: ${locationLabel}` : `Ubicación por defecto: ${locationLabel}. Toca para usar tu ubicación`}
                >
                  {locatingUser ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                  <span>{locationLabel}</span>
                  {(ubicacionEstado === 'denegada' || ubicacionEstado === 'error') && (
                    <span className="text-sm font-normal underline decoration-dotted">· toca para usar tu ubicación</span>
                  )}
                </button>
                <h1 className="text-2xl sm:text-3xl font-bold mb-1">
                  {firstName ? `Hola, ${firstName}` : 'Hola'}
                </h1>
                <p className="text-sm sm:text-base font-medium mb-5">¿Qué necesitas hoy en tu región?</p>

                <form onSubmit={handleSearchSubmit} className="relative" data-tour="home-search">
                  <Search className="absolute z-10 left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Busca negocios o productos"
                    aria-label="Buscar negocios o productos"
                    className="w-full rounded-2xl bg-white/90 backdrop-blur pl-11 pr-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-600 shadow-lg [text-shadow:none] focus:outline-none focus:ring-2 focus:ring-white"
                  />
                </form>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 rounded-t-3xl bg-background/95 backdrop-blur-md shadow-[0_-12px_32px_-12px_rgba(0,0,0,0.35)]">
        <main className="max-w-5xl mx-auto px-5 sm:px-6 py-8 space-y-10">
          {/* Categorías */}
          <section data-tour="home-categories">
            <h2 className="text-base font-bold text-foreground mb-4">Categorías</h2>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-4">
              {SERVICE_CATEGORIES_LIST.map((name) => (
                <CategoryTile key={name} name={name} />
              ))}
            </div>
          </section>

          {/* Negocios cerca de ti */}
          <section data-tour="home-nearby">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-foreground">Cerca de ti</h2>
              <Link to="/servicios" className="inline-flex min-h-[44px] items-center px-2 -mr-2 text-sm font-semibold text-primary">Ver todo</Link>
            </div>
            {loadingStores ? (
              <div className="flex gap-3 overflow-hidden" role="status" aria-label="Cargando negocios">
                {[0, 1, 2].map((i) => <TarjetaEsqueleto key={i} />)}
              </div>
            ) : nearbyStores.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center border border-dashed rounded-xl">
                Todavía no hay negocios registrados en tu zona.
              </p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {nearbyStores.map((store) => (
                  <StoreCard key={store.id} store={store} />
                ))}
              </div>
            )}
          </section>

          {/* Únete a AmiOriente */}
          <section data-tour="home-join">
            <h2 className="text-base font-bold text-foreground mb-4">Únete a AmiOriente</h2>
            <div className="grid grid-cols-3 gap-3">
              {ROLES.map((role) => (
                <RoleCard key={role.title} {...role} />
              ))}
            </div>
          </section>
        </main>

        <footer className="max-w-5xl mx-auto px-5 sm:px-6 pb-24 md:pb-10 pt-2 text-xs text-muted-foreground">
          <nav aria-label="Información legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/terminos" className="inline-flex min-h-[44px] items-center hover:text-primary hover:underline">Términos y Condiciones</Link>
            <Link to="/privacidad" className="inline-flex min-h-[44px] items-center hover:text-primary hover:underline">Privacidad y tratamiento de datos</Link>
            <Link to="/datos-personales" className="inline-flex min-h-[44px] items-center hover:text-primary hover:underline">Mis datos personales</Link>
            <Link to="/precios" className="inline-flex min-h-[44px] items-center hover:text-primary hover:underline">Comisión y tarifas</Link>
            <Link to="/contacto" className="inline-flex min-h-[44px] items-center hover:text-primary hover:underline">Contacto</Link>
          </nav>
        </footer>
        </div>
      </div>
    </>
  );
};

export default HomePage;
