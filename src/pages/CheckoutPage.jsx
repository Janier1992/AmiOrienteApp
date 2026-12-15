import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useNavigate } from 'react-router-dom';
import { useCartStore, useCartActions } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import SelectorDeUbicacion from '@/components/maps/SelectorDeUbicacion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/use-toast';
import { Loader2, ArrowLeft, Banknote, CreditCard, MapPin, Tag, X, Truck, LocateFixed } from 'lucide-react';
import orderService from '@/services/orderService';
import { iniciarPagoEnLinea } from '@/lib/pagosEnLinea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/lib/customSupabaseClient';
import { SERVICE_FEE, DELIVERY_BASE_FEE } from '@/lib/constants';
import {
  validarDireccion, dentroDeColombia, redondearCoordenada, claveDePedido, totalEsperado, diferenciaDeTotal,
} from '@/lib/checkout';

const CheckoutPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const items = useCartStore(state => state.items);
  const { getCartTotal, clearCart, removeFromCart } = useCartActions();
  const [processing, setProcessing] = useState(false);
  const [metodoDePago, setMetodoDePago] = useState('efectivo'); // 'efectivo' | 'wompi'
  // Tras un pedido exitoso se vacía el carrito; sin esta guarda el efecto de
  // abajo lo tomaba por un carrito vacío y redirigía a /productos, pisando la
  // pantalla de confirmación.
  const orderPlacedRef = useRef(false);
  // Identifica este intento de compra: si se reintenta (corte de red, doble toque) el servidor
  // devuelve el pedido ya creado en vez de duplicarlo. Se renueva al terminar con éxito.
  const intentoRef = useRef(null);
  if (intentoRef.current === null) {
    intentoRef.current = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
  }
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [coords, setCoords] = useState(null); // { lat, lng, precision } de «Usar mi ubicación actual»
  const [locating, setLocating] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]); // «Mis direcciones» (con su punto, si lo tienen)
  const [mostrarMapa, setMostrarMapa] = useState(false);
  const direccionPropuestaRef = useRef(false); // la dirección se propone una sola vez: no pisa lo que la persona ya escribió
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [shippingZones, setShippingZones] = useState({}); // { [store_id]: [{ id, name, shipping_rates: [...] }] }
  const [taxRates, setTaxRates] = useState({}); // { [store_id]: combined rate, e.g. 0.19 }
  const [selectedShipping, setSelectedShipping] = useState({}); // { [store_id]: { zoneId, rateId, price } }

  const total = getCartTotal();

  const groupedItems = useMemo(() => {
    return items.reduce((acc, item) => {
      const storeId = item.store_id;
      if (!acc[storeId]) {
        acc[storeId] = {
          store_id: storeId,
          store_name: item.stores?.name || 'Tienda',
          items: [],
          total: 0,
        };
      }
      acc[storeId].items.push(item);
      acc[storeId].total += item.price * item.quantity;
      return acc;
    }, {});
  }, [items]);

  // El pago en línea cobra un pedido a la vez: con productos de varios negocios solo se ofrece efectivo.
  const pagoEnLineaDisponible = Object.keys(groupedItems).length <= 1;
  const metodoElegido = pagoEnLineaDisponible ? metodoDePago : 'efectivo';

  useEffect(() => {
    if (!user) {
      navigate('/cliente/registro?redirect=/checkout');
      return;
    }
    if (items.length === 0) {
      if (!orderPlacedRef.current) navigate('/productos');
      return;
    }

    // Direcciones guardadas: la predeterminada se propone, pero la persona puede cambiarla o marcar otro punto.
    const loadAddresses = async () => {
      if (direccionPropuestaRef.current) return;
      direccionPropuestaRef.current = true;
      let predeterminada = null;
      try {
        const { data } = await supabase.from('user_addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false });
        if (Array.isArray(data)) {
          setSavedAddresses(data);
          predeterminada = data.find((x) => x.is_default && x.lat != null) || null;
        }
      } catch { /* sin direcciones guardadas: se escribe a mano */ }
      if (predeterminada) {
        setDeliveryAddress([predeterminada.address_line, predeterminada.city].filter(Boolean).join(', '));
        setCoords({ lat: Number(predeterminada.lat), lng: Number(predeterminada.lng), precision: 0 });
        return;
      }
      const { data } = await supabase.from('profiles').select('address').eq('id', user.id).single();
      if (data && data.address) {
        setDeliveryAddress(data.address);
      }
    };
    loadAddresses();

  }, [user, items.length, navigate]);

  useEffect(() => {
    const storeIds = Object.keys(groupedItems);
    if (storeIds.length === 0) return;

    const loadShippingAndTaxes = async () => {
      const { data: zonesData } = await supabase
        .from('shipping_zones')
        .select('id, store_id, name, shipping_rates(id, name, price)')
        .in('store_id', storeIds);

      const zonesByStore = {};
      (zonesData || []).forEach(zone => {
        if (!zonesByStore[zone.store_id]) zonesByStore[zone.store_id] = [];
        zonesByStore[zone.store_id].push(zone);
      });
      setShippingZones(zonesByStore);

      const { data: taxesData } = await supabase
        .from('taxes')
        .select('store_id, rate')
        .in('store_id', storeIds);

      const taxByStore = {};
      (taxesData || []).forEach(t => {
        taxByStore[t.store_id] = (taxByStore[t.store_id] || 0) + Number(t.rate);
      });
      setTaxRates(taxByStore);
    };
    loadShippingAndTaxes();
  }, [groupedItems]);

  const handleSelectZone = (storeId, zoneId) => {
    setSelectedShipping(prev => ({ ...prev, [storeId]: { zoneId, rateId: null, price: null } }));
  };

  const handleSelectRate = (storeId, zoneId, rateId, price) => {
    setSelectedShipping(prev => ({ ...prev, [storeId]: { zoneId, rateId, price } }));
  };

  // null = store has no configured zones, use the flat platform default fee
  const getShippingFee = (storeId) => {
    const zones = shippingZones[storeId];
    if (!zones || zones.length === 0) return null;
    return selectedShipping[storeId]?.price ?? undefined;
  };

  const getTaxAmount = (storeId, subtotal) => {
    const rate = taxRates[storeId] || 0;
    return subtotal * rate;
  };

  const totals = useMemo(() => {
    const stores = Object.values(groupedItems);
    let serviceFeeTotal = 0;
    let shippingTotal = 0;
    let taxTotal = 0;
    stores.forEach(group => {
      serviceFeeTotal += SERVICE_FEE;
      const fee = getShippingFee(group.store_id);
      shippingTotal += (fee === null || fee === undefined) ? DELIVERY_BASE_FEE : fee;
      taxTotal += getTaxAmount(group.store_id, group.total);
    });
    const discount = appliedCoupon?.amount || 0;
    const grandTotal = Math.max(0, total + serviceFeeTotal + shippingTotal + taxTotal - discount);
    return { serviceFeeTotal, shippingTotal, taxTotal, discount, grandTotal };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupedItems, selectedShipping, shippingZones, taxRates, appliedCoupon, total]);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setApplyingCoupon(true);
    try {
      const storeIds = Object.keys(groupedItems);
      const { data, error } = await supabase
        .from('discounts')
        .select('*')
        .eq('code', code)
        .in('store_id', storeIds)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (error || !data) {
        toast({ title: "Código inválido", description: "Ese código no existe, no aplica a estos productos o ya expiró.", variant: "destructive" });
        return;
      }
      if (data.usage_limit && data.usage_count >= data.usage_limit) {
        toast({ title: "Código agotado", description: "Este código alcanzó su límite de usos.", variant: "destructive" });
        return;
      }

      const group = groupedItems[data.store_id];
      const amount = data.discount_type === 'percentage'
        ? Math.round(group.total * (Number(data.value) / 100))
        : Math.min(Number(data.value), group.total);

      setAppliedCoupon({
        code: data.code,
        store_id: data.store_id,
        store_name: group.store_name,
        amount,
      });
      toast({ title: "Cupón aplicado", description: `Descuento de $${amount.toLocaleString('es-CO')} en ${group.store_name}.` });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
  };

  const usarDireccionGuardada = (id) => {
    const a = savedAddresses.find((x) => x.id === id);
    if (!a) return;
    setDeliveryAddress([a.address_line, a.city].filter(Boolean).join(', '));
    setCoords(a.lat != null ? { lat: Number(a.lat), lng: Number(a.lng), precision: 0 } : null);
  };

  // Marca el punto exacto de entrega: es lo que ve el domiciliario en el mapa y el cliente al seguirlo.
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast({ title: 'Ubicación no disponible', description: 'Tu dispositivo no permite compartir la ubicación. Escribe la dirección completa.', variant: 'destructive' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = redondearCoordenada(pos.coords.latitude);
        const lng = redondearCoordenada(pos.coords.longitude);
        if (!dentroDeColombia(lat, lng)) {
          toast({ title: 'Ubicación fuera de Colombia', description: 'No pudimos usar esa ubicación. Escribe la dirección de entrega.', variant: 'destructive' });
          return;
        }
        setCoords({ lat, lng, precision: Math.round(pos.coords.accuracy || 0) });
        toast({ title: 'Ubicación marcada', description: 'El domiciliario verá este punto en el mapa.' });
      },
      (err) => {
        setLocating(false);
        const denegada = err?.code === 1;
        toast({
          title: denegada ? 'Permiso de ubicación denegado' : 'No pudimos obtener tu ubicación',
          description: denegada
            ? 'Puedes activarlo en los ajustes del navegador o escribir la dirección completa.'
            : 'Intenta de nuevo al aire libre o escribe la dirección completa.',
          variant: 'destructive',
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const handleProcessOrder = async () => {
    const errorDireccion = validarDireccion(deliveryAddress);
    if (errorDireccion) {
      toast({ title: "Dirección requerida", description: errorDireccion, variant: "destructive" });
      return;
    }

    for (const [storeId, group] of Object.entries(groupedItems)) {
      const zones = shippingZones[storeId];
      if (zones && zones.length > 0 && !selectedShipping[storeId]?.rateId) {
        toast({
          title: "Falta zona de entrega",
          description: `Selecciona tu zona de entrega para ${group.store_name}.`,
          variant: "destructive"
        });
        return;
      }
    }

    setProcessing(true);

    try {
      const stores = Object.values(groupedItems);
      const createdOrders = [];
      const failedStores = [];

      // Procesar una orden por cada tienda. El precio, envío, impuestos,
      // descuento y total los recalcula create_order() en el servidor a
      // partir de precios reales — aquí solo mandamos la intención del
      // cliente (qué producto, cuánta cantidad, qué código/tarifa eligió).
      for (const storeGroup of stores) {
        const isDiscountedStore = appliedCoupon && storeGroup.store_id === appliedCoupon.store_id;
        const shippingSelection = selectedShipping[storeGroup.store_id];
        const orderPayload = {
          store_id: storeGroup.store_id,
          delivery_address: deliveryAddress.trim(),
          delivery_lat: coords?.lat ?? null,
          delivery_lng: coords?.lng ?? null,
          client_key: claveDePedido(intentoRef.current, storeGroup.store_id, storeGroup.items),
          payment_method: metodoElegido,
          notes: deliveryNotes,
          discount_code: isDiscountedStore ? appliedCoupon.code : null,
          shipping_rate_id: shippingSelection?.rateId || null,
        };

        const orderItems = storeGroup.items.map(item => ({
          product_id: item.id,
          quantity: item.quantity
        }));

        // Un fallo en una tienda no debe ocultar ni repetir los pedidos que sí se crearon.
        try {
          const newOrder = await orderService.crearPedido(orderPayload, orderItems);
          createdOrders.push(newOrder);
          // El servidor recalcula con precios reales: si el total final no coincide con el que se mostró, se avisa.
          const fee = getShippingFee(storeGroup.store_id);
          const esperado = totalEsperado({
            subtotal: storeGroup.total,
            envio: fee,
            impuesto: getTaxAmount(storeGroup.store_id, storeGroup.total),
            descuento: isDiscountedStore ? appliedCoupon.amount : 0,
          });
          const diferencia = diferenciaDeTotal(newOrder?.total, esperado);
          if (diferencia !== 0) {
            toast({
              title: `El total de ${storeGroup.store_name} cambió`,
              description: `Se recalculó con los precios actuales: $${Number(newOrder.total).toLocaleString('es-CO')} (${diferencia > 0 ? '+' : '-'}$${Math.abs(diferencia).toLocaleString('es-CO')} frente a lo mostrado).`,
            });
          }
          orderPlacedRef.current = true; // evita que el carrito vacío nos saque de aquí
          // Estos productos ya se pidieron: sacarlos del carrito evita duplicar el pedido al reintentar.
          storeGroup.items.forEach(item => removeFromCart(item.id));
        } catch (storeError) {
          console.error(`Checkout error (${storeGroup.store_name}):`, storeError);
          failedStores.push({ name: storeGroup.store_name, message: storeError.message });
        }
      }

      if (createdOrders.length === 0) {
        throw new Error(failedStores[0]?.message || 'No se pudo registrar tu pedido.');
      }

      if (failedStores.length > 0) {
        orderPlacedRef.current = false;
        toast({
          title: "Pedido creado parcialmente",
          description: `Se crearon ${createdOrders.length} pedido(s), pero no se pudo registrar el de: ${failedStores.map(f => f.name).join(', ')}. Esos productos siguen en tu carrito para que reintentes.`,
          variant: "destructive"
        });
        return;
      }

      // Pago en línea: el pedido queda «Esperando pago» (el negocio no lo ve) y se lleva al cliente a Wompi.
      if (metodoElegido === 'wompi' && createdOrders.length === 1 && createdOrders[0]?.id) {
        orderPlacedRef.current = true;
        intentoRef.current = null;
        try {
          const urlDePago = await iniciarPagoEnLinea(createdOrders[0].id);
          clearCart();
          window.location.assign(urlDePago);
        } catch (errorPago) {
          clearCart();
          toast({
            title: 'No pudimos abrir el pago en línea',
            description: `${errorPago.message} Tu pedido quedó esperando el pago: puedes pagarlo desde «Mis pedidos» o cancelarlo.`,
            variant: 'destructive',
          });
          navigate('/cliente/dashboard?tab=pedidos');
        }
        return;
      }

      // Simular pequeño delay para UX
      await new Promise(resolve => setTimeout(resolve, 1000));

      orderPlacedRef.current = true;
      intentoRef.current = null; // el próximo pedido es una compra nueva
      clearCart();

      // Con un solo pedido mostramos la pantalla de confirmación con el
      // detalle; con varios (carrito multi-tienda) vamos directo al listado.
      if (createdOrders.length === 1 && createdOrders[0]?.id) {
        navigate(`/confirmacion-pedido?order_id=${createdOrders[0].id}`);
      } else {
        toast({
          title: "¡Pedido Realizado!",
          description: `Se han creado ${stores.length} orden(es) exitosamente.`,
        });
        navigate('/cliente/dashboard?tab=pedidos');
      }

    } catch (error) {
      console.error("Checkout error:", error);
      toast({
        title: "Error al procesar",
        description: error.message || "Hubo un problema registrando tu pedido.",
        variant: "destructive"
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Finalizar Compra - AmiOriente</title>
      </Helmet>
      <div className="container mx-auto px-4 py-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
        <h1 className="text-3xl font-bold mb-8">Finalizar Compra</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Columna Izquierda: Detalles de Entrega */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" /> Dirección de Entrega
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {savedAddresses.length > 0 && (
                  <div className="space-y-2">
                    <Label htmlFor="direcciones-guardadas">Mis direcciones</Label>
                    <select
                      id="direcciones-guardadas"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      defaultValue=""
                      onChange={(e) => usarDireccionGuardada(e.target.value)}
                    >
                      <option value="" disabled>Elegir una dirección guardada…</option>
                      {savedAddresses.map((x) => (
                        <option key={x.id} value={x.id}>{x.name} · {x.address_line}{x.lat == null ? ' (sin punto en el mapa)' : ''}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="address">Dirección y Barrio</Label>
                  <Input
                    id="address"
                    placeholder="Ej: Calle 5 #4-20, Barrio Centro"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    maxLength={300}
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="button" variant="outline" size="sm" onClick={handleUseMyLocation} disabled={locating}>
                      {locating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <LocateFixed className="h-4 w-4 mr-2" />}
                      {coords ? 'Actualizar mi ubicación' : 'Usar mi ubicación actual'}
                    </Button>
                    {coords ? (
                      <span className="text-xs text-green-700 dark:text-green-400">
                        Ubicación marcada{coords.precision ? ` (±${coords.precision} m)` : ''}. El domiciliario verá el punto en el mapa.
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Recomendado: ayuda al domiciliario a llegar sin llamarte.</span>
                    )}
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMostrarMapa((v) => !v)}>
                      {mostrarMapa ? 'Ocultar mapa' : 'Ajustar el punto en el mapa'}
                    </Button>
                  </div>
                  {mostrarMapa && (
                    <SelectorDeUbicacion
                      value={coords ? { lat: coords.lat, lng: coords.lng } : null}
                      textoDeBusqueda={deliveryAddress}
                      alto="h-52"
                      onChange={({ lat, lng, direccion, ciudad, precision }) => {
                        setCoords({ lat, lng, precision: precision || 0 });
                        setDeliveryAddress((x) => (x.trim() ? x : [direccion, ciudad].filter(Boolean).join(', ')));
                      }}
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Instrucciones Adicionales (Opcional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Ej: Casa blanca de dos pisos, golpear fuerte..."
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Items del Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {Object.values(groupedItems).map(group => (
                  <div key={group.store_id} className="border rounded-lg p-4 bg-slate-50">
                    <h3 className="font-bold mb-3 text-lg flex justify-between">
                      <span>{group.store_name}</span>
                      <span className="text-sm font-normal text-muted-foreground">Subtotal: ${group.total.toLocaleString('es-CO')}</span>
                    </h3>
                    {shippingZones[group.store_id]?.length > 0 && (
                      <div className="mb-3 flex flex-col sm:flex-row gap-2 bg-card p-3 rounded border">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                          <Truck className="h-4 w-4" /> Envío:
                        </div>
                        <Select
                          value={selectedShipping[group.store_id]?.zoneId || ''}
                          onValueChange={(zoneId) => handleSelectZone(group.store_id, zoneId)}
                        >
                          <SelectTrigger className="sm:w-48 h-8 text-xs"><SelectValue placeholder="Zona de entrega" /></SelectTrigger>
                          <SelectContent>
                            {shippingZones[group.store_id].map(zone => (
                              <SelectItem key={zone.id} value={zone.id}>{zone.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedShipping[group.store_id]?.zoneId && (
                          <Select
                            value={selectedShipping[group.store_id]?.rateId || ''}
                            onValueChange={(rateId) => {
                              const zone = shippingZones[group.store_id].find(z => z.id === selectedShipping[group.store_id].zoneId);
                              const rate = zone?.shipping_rates?.find(r => r.id === rateId);
                              handleSelectRate(group.store_id, zone.id, rateId, rate ? Number(rate.price) : null);
                            }}
                          >
                            <SelectTrigger className="sm:w-48 h-8 text-xs"><SelectValue placeholder="Tarifa" /></SelectTrigger>
                            <SelectContent>
                              {(shippingZones[group.store_id].find(z => z.id === selectedShipping[group.store_id].zoneId)?.shipping_rates || []).map(rate => (
                                <SelectItem key={rate.id} value={rate.id}>{rate.name} - ${Number(rate.price).toLocaleString('es-CO')}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    )}
                    <div className="space-y-2">
                      {group.items.map(item => (
                        <div key={item.id} className="flex justify-between items-center text-sm bg-card p-2 rounded border-b last:border-0 border-slate-100">
                          <div className="flex items-center gap-3">
                            {item.image_url && <img src={item.image_url} alt={item.name} className="h-10 w-10 object-cover rounded" />}
                            <div>
                              <p className="font-medium">{item.name}</p>
                              <p className="text-xs text-muted-foreground">Cant: {item.quantity}</p>
                            </div>
                          </div>
                          <p>${(item.price * item.quantity).toLocaleString('es-CO')}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Tag className="h-5 w-5" /> Código de Descuento
                </CardTitle>
              </CardHeader>
              <CardContent>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between p-3 border border-green-200 bg-green-50 rounded-md">
                    <div>
                      <p className="font-semibold text-green-800">{appliedCoupon.code}</p>
                      <p className="text-xs text-green-700 dark:text-green-400">-${appliedCoupon.amount.toLocaleString('es-CO')} en {appliedCoupon.store_name}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={handleRemoveCoupon}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      placeholder="Ingresa tu código"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                    />
                    <Button variant="outline" onClick={handleApplyCoupon} disabled={applyingCoupon || !couponInput.trim()}>
                      {applyingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Aplicar'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Columna Derecha: Resumen y Pago */}
          <div>
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle>Resumen de Pago</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <fieldset className="space-y-2" aria-label="Método de pago">
                  <legend className="text-sm font-semibold mb-1">¿Cómo quieres pagar?</legend>
                  <label className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${metodoElegido === 'efectivo' ? 'border-green-600 bg-green-50 dark:bg-green-950/30' : ''}`}>
                    <input type="radio" name="metodo-de-pago" value="efectivo" className="mt-1" checked={metodoElegido === 'efectivo'} onChange={() => setMetodoDePago('efectivo')} />
                    <span className="text-xs">
                      <span className="font-bold flex items-center gap-1 text-sm"><Banknote className="h-4 w-4" /> Efectivo al recibir</span>
                      Pagas cuando el domiciliario te entregue el pedido.
                    </span>
                  </label>
                  <label className={`flex items-start gap-3 rounded-md border p-3 ${pagoEnLineaDisponible ? 'cursor-pointer' : 'opacity-60'} ${metodoElegido === 'wompi' ? 'border-green-600 bg-green-50 dark:bg-green-950/30' : ''}`}>
                    <input type="radio" name="metodo-de-pago" value="wompi" className="mt-1" disabled={!pagoEnLineaDisponible} checked={metodoElegido === 'wompi'} onChange={() => setMetodoDePago('wompi')} />
                    <span className="text-xs">
                      <span className="font-bold flex items-center gap-1 text-sm"><CreditCard className="h-4 w-4" /> Pago en línea (Wompi)</span>
                      Tarjeta, PSE, Nequi y más, en la página segura de Wompi. El negocio recibe tu pedido cuando se aprueba el pago.
                      {!pagoEnLineaDisponible && <span className="block mt-1 font-semibold">Disponible al comprar de un solo negocio a la vez.</span>}
                    </span>
                  </label>
                </fieldset>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal Productos</span>
                    <span>${total.toLocaleString('es-CO')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Servicio</span>
                    <span>${totals.serviceFeeTotal.toLocaleString('es-CO')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Domicilio</span>
                    <span>${totals.shippingTotal.toLocaleString('es-CO')}</span>
                  </div>
                  {totals.taxTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Impuestos</span>
                      <span>${Math.round(totals.taxTotal).toLocaleString('es-CO')}</span>
                    </div>
                  )}
                  {appliedCoupon && (
                    <div className="flex justify-between text-green-700 dark:text-green-400">
                      <span>Descuento ({appliedCoupon.code})</span>
                      <span>-${appliedCoupon.amount.toLocaleString('es-CO')}</span>
                    </div>
                  )}
                  <div className="border-t pt-2 flex justify-between font-bold text-lg">
                    <span>Total Estimado</span>
                    <span>${Math.round(totals.grandTotal).toLocaleString('es-CO')}</span>
                  </div>
                </div>

                <div className="pt-4">
                  <Button
                    onClick={handleProcessOrder}
                    className="w-full bg-green-700 text-white hover:bg-green-800"
                    size="lg"
                    disabled={processing}
                  >
                    {processing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Procesando...
                      </>
                    ) : (
                      metodoElegido === 'wompi' ? 'Pagar en línea' : 'Confirmar Pedido'
                    )}
                  </Button>
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    Al confirmar, aceptas los{' '}
                    <Link to="/terminos" target="_blank" rel="noopener noreferrer" className="underline">Términos y Condiciones</Link>.
                    El valor total ya incluye el costo del domicilio.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
};

export default CheckoutPage;