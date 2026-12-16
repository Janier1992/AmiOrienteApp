
import PortadaIlustrada from '@/components/ilustraciones/PortadaIlustrada';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import React, { useState, useEffect, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import { Map as MapIcon, Star, Search, Loader2, MapPin } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import { SAMPLE_TOURISM_SPOTS } from '@/data/sample-data';
import { isDemoMode } from '@/lib/demoMode';
import { motion, AnimatePresence } from 'framer-motion';
import marinillaPhoto from '@/assets/marinilla.jpg';
import TourismSpotModal from '@/components/tourism/TourismSpotModal';
import { urlMapaEstatico } from '@/lib/maps/config';

/**
 * Foto del lugar. Orden: foto real cargada → mapa de su ubicación (si hay MapTiler) → fondo neutro.
 * Si una imagen falla, pasa sola a la siguiente opción.
 */
const FotoDelLugar = ({ spot }) => {
  const opciones = React.useMemo(() => {
    const lista = [];
    if (spot.image_urls?.[0]) lista.push({ src: spot.image_urls[0], mapa: false });
    const mapa = urlMapaEstatico(spot.latitude, spot.longitude);
    if (mapa) lista.push({ src: mapa, mapa: true });
    lista.push({ src: null, mapa: false, ilustrada: true }); // sin foto ni mapa: portada ilustrada de la categoría
    return lista;
  }, [spot.image_urls, spot.latitude, spot.longitude]);
  const [i, setI] = React.useState(0);
  const actual = opciones[Math.min(i, opciones.length - 1)];
  if (actual.ilustrada) {
    return <PortadaIlustrada categoria={spot.category_name} etiqueta={`${spot.name} (sin foto)`} tamano="h-24 w-24" className="absolute inset-0 group-hover:scale-105 transition-transform duration-500" />;
  }
  return (
    <>
      <img
        alt={actual.mapa ? `Ubicación de ${spot.name}` : spot.name}
        className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-500"
        src={actual.src}
        loading="lazy"
        onError={() => setI((n) => Math.min(n + 1, opciones.length - 1))}
      />
      {actual.mapa && (
        <MapPin className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full h-8 w-8 text-red-600 drop-shadow fill-red-600/30" aria-hidden="true" />
      )}
    </>
  );
};

const TourismCard = ({ spot, onSelect }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95 }}
    transition={{ duration: 0.3 }}
    className="h-full"
    onClick={() => onSelect(spot)}
  >
    <Card className="overflow-hidden h-full flex flex-col hover:shadow-xl transition-all duration-300 cursor-pointer group border-slate-200 bg-white/90 backdrop-blur-sm">
      <div className="relative h-56 overflow-hidden">
        <div className="absolute inset-0 bg-slate-200 animate-pulse" /> {/* Loading skeleton placeholder */}
        <FotoDelLugar spot={spot} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />
        
        {Number(spot.rating) > 0 && (
          <div className="absolute top-3 right-3 flex gap-2">
             <div className="bg-white/90 backdrop-blur text-xs font-bold px-2 py-1 rounded-full shadow-sm text-slate-800 flex items-center">
                <Star className="h-3 w-3 mr-1 fill-yellow-400 text-yellow-400" />
                {Number(spot.rating)}
            </div>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3">
             <span className="inline-block bg-primary/90 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded mb-1">
                {spot.category_name}
             </span>
             <h3 className="text-white font-bold text-lg leading-tight shadow-black drop-shadow-md">{spot.name}</h3>
        </div>
      </div>
      
      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div>
            <div className="flex items-start text-muted-foreground mb-3">
                <MapPin className="h-3.5 w-3.5 mt-1 mr-1.5 flex-shrink-0 text-primary" />
                <span className="text-xs line-clamp-1">{spot.address}</span>
            </div>
            <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                {spot.description}
            </p>
        </div>
        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
            <span className="text-xs font-medium text-primary cursor-pointer hover:underline flex items-center gap-1">
                Ver detalles
            </span>
            {spot.category_name === 'Hoteles' && <span className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded border border-green-100 font-medium">Reservar</span>}
            {spot.category_name === 'Restaurantes' && <span className="text-xs bg-orange-50 text-orange-700 px-2 py-1 rounded border border-orange-100 font-medium">Pedir</span>}
        </div>
      </CardContent>
    </Card>
  </motion.div>
);

const TourismPage = () => {
  const [spots, setSpots] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpot, setSelectedSpot] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setLoadError(false);
      
      try {
          // Fetch categories
          const { data: categoriesData, error: categoriesError } = await supabase
            .from('tourism_categories')
            .select('*');

          // Fetch spots with category join
          const { data: spotsData, error: spotsError } = await supabase
            .from('tourism_spots')
            .select('*, tourism_categories(name)');

          // Una falla de consulta no es lo mismo que «aún no hay lugares»: se avisa y se permite reintentar.
          if (spotsError || categoriesError) setLoadError(true);

          let fetchedCategories = categoriesData || [];
          let fetchedSpots = [];

          if (!spotsError && spotsData) {
              fetchedSpots = spotsData.map(s => ({
                  ...s, 
                  category_name: s.tourism_categories?.name
              }));
          }

          // Los lugares de ejemplo solo se usan en modo demostración (ver
          // src/lib/demoMode.js): en producción solo se muestran los reales.
          if (isDemoMode && fetchedSpots.length === 0) {
              fetchedSpots = SAMPLE_TOURISM_SPOTS;
              const cats = [...new Set(SAMPLE_TOURISM_SPOTS.map(s => s.category_name))];
              fetchedCategories = cats.map((name, i) => ({ id: i, name }));
          }

          setCategories(fetchedCategories);
          setSpots(fetchedSpots);

      } catch (e) {
          console.error("Critical error in TourismPage:", e);
          setLoadError(true);
          if (isDemoMode) {
            setSpots(SAMPLE_TOURISM_SPOTS);
            const cats = [...new Set(SAMPLE_TOURISM_SPOTS.map(s => s.category_name))];
            setCategories(cats.map((name, i) => ({ id: i, name })));
          }
      } finally {
          setLoading(false);
      }
    };
    
    fetchData();
  }, [reloadKey]);

  const filteredSpots = useMemo(() => {
    return spots.filter(spot => {
      const matchesCategory = selectedCategory === 'Todos' || spot.category_name === selectedCategory;
      const matchesSearch = spot.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            (spot.address && spot.address.toLowerCase().includes(searchTerm.toLowerCase())) ||
                            (spot.description && spot.description.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [spots, selectedCategory, searchTerm]);

  return (
    <>
      <Helmet>
        <title>Turismo en Marinilla - AmiOriente</title>
        <meta name="description" content="Descubre Marinilla: Hoteles, Restaurantes, Cultura y Naturaleza en el corazón de Antioquia." />
      </Helmet>
      
      <div className="min-h-screen bg-slate-50/50">
        {/* Hero Section */}
        <header className="relative bg-slate-900 text-white py-24 px-4 overflow-hidden">
          <div className="absolute inset-0 z-0">
             <img 
                src={marinillaPhoto} 
                alt="Marinilla Background" 
                className="w-full h-full object-cover opacity-40 blur-sm scale-105"
             />
             <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-900/90"></div>
          </div>
          
          <div className="relative z-10 max-w-4xl mx-auto text-center">
            <motion.div initial={{opacity: 0, y: 30}} animate={{opacity: 1, y: 0}} transition={{duration: 0.6}}>
                <h1 className="text-4xl md:text-6xl font-extrabold mb-6 tracking-tight">
                  Descubre <span className="text-primary bg-clip-text text-transparent bg-gradient-to-r from-green-400 to-emerald-600">Marinilla</span>
                </h1>
                <p className="text-lg md:text-2xl text-slate-200 mb-8 max-w-2xl mx-auto font-light leading-relaxed">
                  La Esparta Colombiana te espera con su riqueza histórica, su gastronomía única y paisajes inolvidables.
                </p>
            </motion.div>
            
            {/* Search Bar in Hero */}
            <motion.div 
                initial={{opacity: 0, scale: 0.9}} 
                animate={{opacity: 1, scale: 1}} 
                transition={{duration: 0.5, delay: 0.3}}
                className="max-w-xl mx-auto relative group"
            >
              <div className="absolute inset-0 bg-white/20 blur-xl rounded-full group-hover:bg-white/30 transition-all"></div>
              <div className="relative flex items-center bg-white rounded-full shadow-2xl p-2">
                <Search className="h-6 w-6 text-slate-500 ml-3" />
                <Input 
                  type="text" 
                  placeholder="Busca hoteles, restaurantes, lugares..."
                  className="border-none shadow-none focus-visible:ring-0 text-slate-800 placeholder:text-slate-400 h-12 text-base bg-transparent"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </motion.div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 -mt-10 relative z-20">
          {/* Categories Nav */}
          <div className="flex flex-wrap justify-center gap-3 mb-10">
              <Button 
                variant={selectedCategory === 'Todos' ? 'default' : 'secondary'} 
                className={`rounded-full shadow-lg transition-all ${selectedCategory === 'Todos' ? 'bg-primary hover:bg-primary/90' : 'bg-white hover:bg-slate-100 text-slate-700'}`}
                onClick={() => setSelectedCategory('Todos')}
              >
                Todos
              </Button>
              {categories.filter((cat) => spots.some((s) => s.category_name === cat.name)).map((cat, idx) => {
                const { Ilustracion: Icon } = visualDeCategoria(cat.name);
                return (
                  <Button 
                    key={cat.id || idx} 
                    variant={selectedCategory === cat.name ? 'default' : 'secondary'}
                    className={`rounded-full shadow-lg border-0 transition-all ${selectedCategory === cat.name ? 'bg-primary hover:bg-primary/90 text-white' : 'bg-white hover:bg-slate-100 text-slate-700'}`}
                    onClick={() => setSelectedCategory(cat.name)}
                  >
                    <Icon className="h-6 w-6 mr-2" />
                    {cat.name}
                  </Button>
                );
              })}
          </div>

          {/* Results Grid */}
          {loading ? (
            <div className="flex flex-col justify-center items-center h-64 text-slate-500">
              <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
              <p>Cargando lo mejor de Marinilla...</p>
            </div>
          ) : (
            <AnimatePresence mode='popLayout'>
               {filteredSpots.length > 0 ? (
                  <motion.div 
                    layout 
                    className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
                  >
                    {filteredSpots.map(spot => (
                      <TourismCard key={spot.id} spot={spot} onSelect={setSelectedSpot} />
                    ))}
                  </motion.div>
               ) : (
                 <motion.div 
                    initial={{opacity: 0}} animate={{opacity: 1}} 
                    className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300"
                 >
                    <MapIcon className="h-20 w-20 text-slate-200 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold text-slate-700 mb-2">
                      {loadError ? 'No pudimos cargar los lugares' : spots.length === 0 ? 'Pronto habrá lugares para descubrir' : 'No encontramos resultados'}
                    </h2>
                    <p className="text-slate-500 max-w-md mx-auto">
                        {loadError
                          ? 'Revisa tu conexión e inténtalo de nuevo.'
                          : spots.length === 0
                          ? 'Estamos sumando sitios turísticos y hoteles de Marinilla. Vuelve muy pronto.'
                          : 'Intenta con otra categoría o busca algo diferente en Marinilla.'}
                    </p>
                    <Button 
                        variant="link" 
                        onClick={() => {
                          if (loadError) { setReloadKey(k => k + 1); return; }
                          setSelectedCategory('Todos'); setSearchTerm('');
                        }}
                        className="mt-4 text-primary"
                    >
                        {loadError ? 'Reintentar' : 'Ver todo'}
                    </Button>
                 </motion.div>
               )}
            </AnimatePresence>
          )}
        </main>
      </div>

      <TourismSpotModal spot={selectedSpot} isOpen={!!selectedSpot} onClose={() => setSelectedSpot(null)} />
    </>
  );
};

export default TourismPage;
