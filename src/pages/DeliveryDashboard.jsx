import PushToggle from '@/components/shared/PushToggle';
import { useNewDeliveryAlerts } from '@/hooks/use-new-delivery-alerts';
import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Truck, LogOut, Package, History, Loader2, Menu, Home, X, DollarSign, HelpCircle } from 'lucide-react';
import { ONBOARDING_REPLAY_EVENT } from '@/lib/onboarding';
import { toast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { cierreDeSesionReciente } from '@/lib/cierreDeSesion';
import { supabase } from '@/lib/customSupabaseClient';
import { deliveryService } from '@/services/deliveryService';
import { Helmet } from 'react-helmet';
import AvailableOrdersTab from '@/components/delivery-dashboard/AvailableOrdersTab';
import InProgressOrdersTab from '@/components/delivery-dashboard/InProgressOrdersTab';
import HistoryOrdersTab from '@/components/delivery-dashboard/HistoryOrdersTab';
import DriverDeclarationDialog from '@/components/delivery-dashboard/DriverDeclarationDialog';
import DriverPhotoDialog from '@/components/delivery-dashboard/DriverPhotoDialog';
import { useDriverLocationSharing } from '@/hooks/use-driver-location-sharing';
import { useScreenWakeLock } from '@/hooks/use-screen-wake-lock';
import { driverDeclarationService } from '@/services/driverDeclarationService';
import { formatearEntregaActual, formatearHistorial } from '@/lib/deliveryFormat';

// Carga diferida: arrastra la librería de gráficos (recharts, ~350 kB) que solo se usa en 'Ganancias'
const EarningsTab = lazy(() => import('@/components/delivery-dashboard/EarningsTab'));

// ... (existing imports)

// ... inside DeliveryDashboard component ...




// ... (DeliverySidebar component remains unchanged, assuming it is defined above or imported)
const DeliverySidebar = ({ isOpen, onClose, activeTab, onTabChange, isConnected, onConnect, onLogout, user }) => {
  const navigate = useNavigate();
  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`
                  fixed top-0 left-0 z-50 h-full w-64 bg-card border-r shadow-lg lg:shadow-none lg:relative lg:translate-x-0
                  transform transition-transform duration-300 ease-in-out
                  ${isOpen ? 'translate-x-0' : '-translate-x-full'}
                `}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 border-b px-4 shrink-0 bg-primary/5">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              <span className="font-bold text-lg">Domiciliario</span>
            </div>
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="p-4 space-y-4 flex-1">
            <div id="delivery-status-card" data-tour="delivery-connect" className="p-4 bg-muted/30 rounded-lg border">
              <p className="text-sm font-medium mb-2">Estado: <span className={isConnected ? "text-green-700 dark:text-green-400" : "text-muted-foreground"}>{isConnected ? "Conectado" : "Desconectado"}</span></p>
              <Button
                onClick={onConnect}
                size="sm"
                className={`w-full ${isConnected ? "bg-destructive hover:bg-destructive/80" : "bg-primary hover:bg-primary/80"}`}
              >
                {isConnected ? "Desconectarse" : "Conectarse"}
              </Button>
            </div>

            <div className="space-y-1">
              <Button
                variant={activeTab === 'disponibles' ? 'secondary' : 'ghost'}
                className="w-full justify-start"
                onClick={() => { onTabChange('disponibles'); onClose(); }}
              >
                <Package className="mr-2 h-4 w-4" /> Disponibles
              </Button>
              <Button
                variant={activeTab === 'curso' ? 'secondary' : 'ghost'}
                className="w-full justify-start"
                onClick={() => { onTabChange('curso'); onClose(); }}
              >
                <Truck className="mr-2 h-4 w-4" /> En curso
              </Button>
              <Button
                variant={activeTab === 'historial' ? 'secondary' : 'ghost'}
                className="w-full justify-start"
                onClick={() => { onTabChange('historial'); onClose(); }}
              >
                <History className="mr-2 h-4 w-4" /> Historial
              </Button>
            </div>
          </div>

          <div className="p-4 border-t space-y-2 bg-muted/10">
            <div className="px-2 pb-2">
              <p className="text-xs font-medium text-muted-foreground">Conectado como:</p>
              <p className="text-sm truncate font-semibold" title={user?.email}>{user?.email}</p>
            </div>
            <PushToggle />
            <Button variant="outline" className="w-full justify-start" onClick={() => navigate('/')}>
              <Home className="mr-2 h-4 w-4" /> Ir al inicio
            </Button>
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => { onClose(); setTimeout(() => window.dispatchEvent(new Event(ONBOARDING_REPLAY_EVENT)), 300); }}
            >
              <HelpCircle className="mr-2 h-4 w-4" /> Ver recorrido
            </Button>
            <Button variant="ghost" className="w-full justify-start text-red-600 dark:text-red-400 hover:text-red-700 hover:bg-red-50" onClick={onLogout}>
              <LogOut className="mr-2 h-4 w-4" /> Cerrar Sesión
            </Button>
          </div>
        </div>
      </aside>
    </>
  )
}

const DeliveryDashboard = () => {
  const navigate = useNavigate();
  const { user, signOut, loading: authLoading } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('disponibles');

  // Estados para datos
  const [availableOrders, setAvailableOrders] = useState([]);
  const [currentDelivery, setCurrentDelivery] = useState(null);
  const [historyOrders, setHistoryOrders] = useState([]);
  const [availableLoaded, setAvailableLoaded] = useState(false);
  useNewDeliveryAlerts(availableOrders, availableLoaded);

  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Requisitos para operar: null = aún no se sabe; si no, { declaration, photo } (true = ya lo tiene)
  const [compliance, setCompliance] = useState(null);
  const [isDeclarationOpen, setIsDeclarationOpen] = useState(false);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);

  const fetchData = useCallback(async (currentUserId, { silencioso = false } = {}) => {
    if (!currentUserId) return;
    if (!silencioso) setLoading(true);
    // Cada lista se carga por separado: si una falla, las otras se siguen mostrando.
    const [disponibles, actual, historial] = await Promise.allSettled([
      deliveryService.obtenerPedidosDisponibles(),
      deliveryService.obtenerEntregaActual(currentUserId),
      deliveryService.obtenerHistorialEntregas(currentUserId),
    ]);
    if (disponibles.status === 'fulfilled') {
      setAvailableOrders(disponibles.value || []);
      setAvailableLoaded(true);
    }
    if (actual.status === 'fulfilled') setCurrentDelivery(formatearEntregaActual(actual.value));
    if (historial.status === 'fulfilled') setHistoryOrders(formatearHistorial(historial.value));
    if (disponibles.status === 'rejected') {
      console.error("Error cargando pedidos disponibles:", disponibles.reason);
      // Solo se avisa en la carga normal; el refresco silencioso no molesta cada 20 s.
      if (!silencioso) {
        toast({ title: "No se pudieron cargar los pedidos disponibles", description: disponibles.reason?.message || "Intenta de nuevo en un momento.", variant: "destructive" });
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      // Si la persona acaba de cerrar sesión, el contexto ya la lleva a la página principal.
      if (!cierreDeSesionReciente()) navigate('/domiciliario/login');
      return;
    }
    if (user.user_metadata?.role !== 'domiciliario') {
      toast({ title: "Acceso no autorizado", description: "Esta sección es solo para domiciliarios.", variant: "destructive" });
      navigate('/');
      return;
    }
    fetchData(user.id);
  }, [user, navigate, authLoading, fetchData]);

  useEffect(() => {
    if (!user) return;
    // Suscripción simplificada para refrescar todo al haber cambios
    const channel = supabase
      .channel('public-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => fetchData(user.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => fetchData(user.id))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchData]);

  // El domiciliario ya no puede leer los pedidos de otros, así que la base no le avisa en vivo de
  // pedidos nuevos: se actualiza sola cada 20 s mientras la pantalla está visible y al volver a ella.
  useEffect(() => {
    if (!user) return undefined;
    const refrescar = () => {
      if (document.visibilityState === 'visible') fetchData(user.id, { silencioso: true });
    };
    const intervalo = setInterval(refrescar, 20000);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, [user, fetchData]);

  // La ubicación solo se comparte mientras hay una entrega en curso (ver el hook).
  const compartiendoUbicacion = Boolean(user?.id && isConnected && (currentDelivery?.length ?? 0) > 0);
  useDriverLocationSharing({
    userId: user?.id,
    conectado: isConnected,
    tieneEntregaEnCurso: (currentDelivery?.length ?? 0) > 0,
  });
  // Con la pantalla apagada el navegador pausa la ubicación: se mantiene encendida
  // solo mientras se comparte.
  const pantalla = useScreenWakeLock(compartiendoUbicacion);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    driverDeclarationService.estadoDelDomiciliario(user.id).then((state) => active && setCompliance(state));
    return () => { active = false; };
  }, [user]);

  const handleConnect = () => setIsConnected(!isConnected);

  const handleLogout = async () => {
    await signOut();
    toast({ title: "Sesión cerrada" });
  };

  const handleAcceptOrder = async (orderId) => {
    if (!user) return;
    if (compliance && !compliance.declaration) {
      toast({ title: "Falta tu declaración firmada", description: "Fírmala para poder aceptar pedidos.", variant: "destructive" });
      setIsDeclarationOpen(true);
      return;
    }
    if (compliance && !compliance.photo) {
      toast({ title: "Falta tu fotografía", description: "Tómatela para poder aceptar pedidos.", variant: "destructive" });
      setIsPhotoOpen(true);
      return;
    }
    try {
      await deliveryService.aceptarEntrega(orderId, user.id);
      await fetchData(user.id);

      toast({ title: "¡Pedido Aceptado!", description: "El pedido ahora está en tu lista 'En Curso'." });
      setActiveTab('curso');
    } catch (error) {
      console.error("Error accepting order:", error);
      // El servidor también exige la declaración firmada: si la interfaz no lo sabía, se corrige y se abre el formulario.
      if (/firmar tu declaraci/i.test(error.message || '')) {
        setCompliance((c) => ({ declaration: false, photo: c?.photo ?? false }));
        setIsDeclarationOpen(true);
      } else if (/fotograf/i.test(error.message || '')) {
        setCompliance((c) => ({ declaration: c?.declaration ?? true, photo: false }));
        setIsPhotoOpen(true);
      }
      toast({ title: "Error", description: error.message || "No se pudo aceptar el pedido.", variant: "destructive" });
    }
  };

  const handleCompleteOrder = async (orderId, foto = null) => {
    try {
      // La foto es opcional: si no se puede guardar, la entrega se completa igual y se avisa.
      if (foto) {
        try {
          const { publicada } = await deliveryService.guardarPruebaDeEntrega(user.id, orderId, foto);
          if (!publicada) toast({ title: 'La foto quedó guardada', description: 'No pudo mostrarse en el chat, pero sirve como respaldo.' });
        } catch (errorFoto) {
          console.error('No se guardó la foto de entrega:', errorFoto);
          toast({ title: 'No se guardó la foto', description: 'La entrega se completará sin ella.', variant: 'destructive' });
        }
      }
      await deliveryService.actualizarEstadoEntrega(orderId, 'Entregado');
      await fetchData(user.id);

      toast({ title: "¡Entrega Completada!", description: "¡Buen trabajo!" });
      setActiveTab('historial');
    } catch (error) {
      console.error("Error completing order:", error);
      toast({ title: "Error", description: error.message || "No se pudo completar la entrega.", variant: "destructive" });
    }
  };

  // «Ya recogí el pedido»: deja registrada la hora de recogida (y si luego lo devuelve, el negocio sabe que ya salió).
  const handlePickedUp = async (orderId) => {
    try {
      await deliveryService.actualizarEstadoEntrega(orderId, 'Recogido');
      await fetchData(user.id);
      toast({ title: 'Recogida registrada', description: 'Ahora llévalo al cliente.' });
    } catch (error) {
      console.error('Error registrando la recogida:', error);
      toast({ title: 'No se pudo registrar la recogida', description: error.message || 'Intenta de nuevo.', variant: 'destructive' });
    }
  };

  const handleReleaseOrder = async (orderId, motivo, yaRecogido) => {
    try {
      const nuevoEstado = await deliveryService.soltarEntrega(orderId, motivo, yaRecogido);
      await fetchData(user.id);
      toast({
        title: 'Pedido devuelto al negocio',
        description: nuevoEstado === 'En preparación'
          ? 'Llévalo de vuelta al negocio: ellos lo marcarán «Listo» otra vez.'
          : 'Otro domiciliario podrá tomarlo.',
      });
      setActiveTab('disponibles');
    } catch (error) {
      console.error('Error releasing order:', error);
      toast({ title: 'Error', description: error.message || 'No se pudo devolver el pedido.', variant: 'destructive' });
      throw error;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2 text-foreground">Cargando...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      <Helmet>
        <title>Panel Domiciliario</title>
      </Helmet>

      {/* Mobile Toggle Button */}
      <Button
        variant="outline"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden shadow-md bg-background"
        onClick={() => setIsSidebarOpen(true)}
        data-tour="delivery-connect"
      >
        <Menu className="h-5 w-5" />
        <span className="sr-only">Menu</span>
      </Button>

      <DeliverySidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isConnected={isConnected}
        onConnect={handleConnect}
        onLogout={handleLogout}
        user={user}
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0 min-w-0 overflow-y-auto max-h-screen">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold">Panel de Entregas</h1>
              <p className="text-muted-foreground">Gestiona tus pedidos disponibles y entregas activas.</p>
            </div>
          </div>

          {compartiendoUbicacion && (
            pantalla.bloqueado ? (
              <p role="status" data-testid="aviso-pantalla" className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
                Compartiendo tu ubicación con el cliente. La pantalla se mantiene encendida hasta que termines la entrega.
              </p>
            ) : (
              <p role="alert" data-testid="aviso-pantalla" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Mantén la app abierta y la pantalla encendida durante la entrega: si la apagas o cambias de app, el cliente deja de ver tu ubicación.
              </p>
            )
          )}

          {compliance && !compliance.declaration && (
            <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>Para aceptar pedidos debes firmar tu declaración de domiciliario independiente (documentos al día, afiliación a seguridad social y tu fotografía).</span>
              <Button size="sm" onClick={() => setIsDeclarationOpen(true)}>Firmar ahora</Button>
            </div>
          )}
          {compliance && compliance.declaration && !compliance.photo && (
            <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>Para aceptar pedidos debes tomarte tu fotografía: tu cliente la verá junto a tu nombre y tu placa.</span>
              <Button size="sm" onClick={() => setIsPhotoOpen(true)}>Tomar mi foto</Button>
            </div>
          )}

          <Card className="bg-card text-card-foreground border-border w-full">
            <CardContent className="p-0 sm:p-6">
              {loading ? <div className="flex items-center justify-center p-8"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div> : (
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-4 mb-6 bg-muted/50 p-1">
                    <TabsTrigger id="tab-trigger-disponibles" value="disponibles" className="flex-col gap-0.5 px-1 py-2 text-[11px] leading-tight sm:flex-row sm:gap-0 sm:text-sm">
                      <Package className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                      <span>Disponibles{" "}({availableOrders.length})</span>
                    </TabsTrigger>
                    <TabsTrigger id="tab-trigger-curso" value="curso" className="flex-col gap-0.5 px-1 py-2 text-[11px] leading-tight sm:flex-row sm:gap-0 sm:text-sm">
                      <Truck className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                      <span>En curso{" "}({currentDelivery ? currentDelivery.length : 0})</span>
                    </TabsTrigger>
                    <TabsTrigger id="tab-trigger-historial" value="historial" className="flex-col gap-0.5 px-1 py-2 text-[11px] leading-tight sm:flex-row sm:gap-0 sm:text-sm">
                      <History className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                      <span>Historial{" "}({historyOrders.length})</span>
                    </TabsTrigger>
                    <TabsTrigger id="tab-trigger-ganancias" value="ganancias" className="flex-col gap-0.5 px-1 py-2 text-[11px] leading-tight sm:flex-row sm:gap-0 sm:text-sm">
                      <DollarSign className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                      <span>Ganancias</span>
                    </TabsTrigger>
                  </TabsList>

                  <div className="p-4 sm:p-0">
                    <TabsContent id="delivery-available-list" value="disponibles" className="mt-0">
                      <AvailableOrdersTab
                        isConnected={isConnected}
                        orders={availableOrders}
                        onAcceptOrder={handleAcceptOrder}
                        onConnect={() => setIsConnected(true)}
                      />
                    </TabsContent>

                    <TabsContent id="delivery-active-map" value="curso" className="mt-0">
                      <InProgressOrdersTab
                        orders={currentDelivery || []}
                        onCompleteOrder={handleCompleteOrder}
                        onPickedUp={handlePickedUp}
                        onReleaseOrder={handleReleaseOrder}
                      />
                    </TabsContent>

                    <TabsContent value="historial" className="mt-0">
                      <HistoryOrdersTab orders={historyOrders} />
                    </TabsContent>

                    <TabsContent value="ganancias" className="mt-0">
                      <Suspense fallback={<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}>
                        <EarningsTab history={historyOrders} />
                      </Suspense>
                    </TabsContent>
                  </div>

                </Tabs>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      {user && (
        <DriverDeclarationDialog
          open={isDeclarationOpen}
          onOpenChange={setIsDeclarationOpen}
          user={user}
          onSigned={() => setCompliance({ declaration: true, photo: true })}
        />
      )}
      <DriverPhotoDialog
        open={isPhotoOpen}
        onOpenChange={setIsPhotoOpen}
        onSaved={() => setCompliance((c) => ({ declaration: c?.declaration ?? true, photo: true }))}
      />
    </div>
  );
};

export default DeliveryDashboard;
