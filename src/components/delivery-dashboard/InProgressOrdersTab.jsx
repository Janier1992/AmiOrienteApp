import React, { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Package, MapPin, Navigation, Phone, Check, Undo2, Camera } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import DeliveryMap from './DeliveryMap';
import OrderChat from '@/components/shared/OrderChat';
import { deliveryService } from '@/services/deliveryService';

/**
 * «Llamar» al cliente. El teléfono se pide al servidor, que solo lo entrega al domiciliario
 * asignado mientras el pedido va en curso; sin teléfono el botón queda deshabilitado.
 */
const LlamarCliente = ({ orderId }) => {
  const [telefono, setTelefono] = useState(null);

  useEffect(() => {
    let activo = true;
    deliveryService
      .obtenerContactoDelCliente(orderId)
      .then((contacto) => activo && setTelefono(contacto?.phone || null))
      .catch(() => activo && setTelefono(null));
    return () => { activo = false; };
  }, [orderId]);

  return (
    <a href={telefono ? `tel:${telefono}` : undefined} aria-disabled={!telefono}>
      <Button variant="outline" size="sm" disabled={!telefono}><Phone className="h-4 w-4 mr-2" />Llamar</Button>
    </a>
  );
};

const MOTIVOS = [
  'Se me dañó la moto o el vehículo',
  'No puedo llegar a la dirección',
  'Tengo una emergencia personal',
  'El pedido o la dirección tienen un problema',
];

/**
 * «No puedo entregar»: devuelve el pedido al negocio con un motivo. Si el domiciliario ya lo recogió,
 * el negocio lo recibe de vuelta y lo marca «Listo» otra vez.
 */
const DevolverPedido = ({ order, onRelease }) => {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [yaRecogido, setYaRecogido] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const texto = motivo.trim();

  const confirmar = async () => {
    setEnviando(true);
    try {
      await onRelease(order.id, texto, yaRecogido);
      setAbierto(false);
      setMotivo('');
      setYaRecogido(false);
    } catch {
      // El panel ya muestra el error; el diálogo queda abierto para reintentar.
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" className="text-red-700 border-red-300 hover:bg-red-50" onClick={() => setAbierto(true)}>
        <Undo2 className="h-4 w-4 mr-2" />No puedo entregar
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !enviando && setAbierto(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Devolver el pedido #{order.id.substring(0, 8)}?</DialogTitle>
            <DialogDescription>
              El pedido vuelve al negocio y deja de ser tuyo. Cuéntanos por qué, para que el negocio lo sepa.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {MOTIVOS.map((m) => (
                <Button key={m} type="button" size="sm" variant={motivo === m ? 'default' : 'outline'} onClick={() => setMotivo(m)}>{m}</Button>
              ))}
            </div>
            <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={3} placeholder="Motivo (obligatorio)" aria-label="Motivo" />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={yaRecogido} onChange={(e) => setYaRecogido(e.target.checked)} />
              <span>Ya recogí el pedido en el negocio (lo devolveré yo)</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbierto(false)} disabled={enviando}>Cancelar</Button>
            <Button className="bg-red-700 text-white hover:bg-red-800" onClick={confirmar} disabled={texto.length < 3 || enviando}>
              {enviando ? 'Devolviendo…' : 'Devolver pedido'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/**
 * «Completar»: antes de cerrar la entrega ofrece tomar una foto como evidencia (opcional).
 * La foto se muestra en el chat del pedido (la ven el cliente y el domiciliario) y queda como respaldo;
 * sin foto, igual se puede completar.
 */
const CompletarEntrega = ({ order, onComplete }) => {
  const [abierto, setAbierto] = useState(false);
  const [foto, setFoto] = useState(null);
  const [vista, setVista] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef(null);

  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista); }, [vista]);

  const elegir = (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setFoto(archivo);
    setVista(URL.createObjectURL(archivo));
  };

  const cerrar = (valor) => {
    if (enviando) return;
    setAbierto(valor);
    if (!valor) { setFoto(null); setVista(null); }
  };

  const confirmar = async () => {
    setEnviando(true);
    try {
      await onComplete(order.id, foto);
      setAbierto(false);
      setFoto(null);
      setVista(null);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <Button size="sm" className="bg-green-700 text-white hover:bg-green-800" onClick={() => setAbierto(true)}><Check className="h-4 w-4 mr-2" />Completar</Button>
      <Dialog open={abierto} onOpenChange={cerrar}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Completar entrega #{order.id.substring(0, 8)}</DialogTitle>
            <DialogDescription>
              Si puedes, toma una foto de la entrega (el pedido en la puerta o con el cliente). Se publica en el chat del pedido,
              donde la ven el cliente y tú, y queda guardada como respaldo.
            </DialogDescription>
          </DialogHeader>
          <input ref={entrada} type="file" accept="image/*" capture="environment" className="hidden" onChange={elegir} aria-label="Foto de la entrega" />
          {vista && <img src={vista} alt="Vista previa de la foto de entrega" className="max-h-60 w-full rounded-md object-cover" />}
          <Button type="button" variant="outline" onClick={() => entrada.current?.click()} disabled={enviando}>
            <Camera className="h-4 w-4 mr-2" />{foto ? 'Tomar otra foto' : 'Tomar foto'}
          </Button>
          <DialogFooter>
            <Button variant="outline" onClick={() => cerrar(false)} disabled={enviando}>Cancelar</Button>
            <Button className="bg-green-700 text-white hover:bg-green-800" onClick={confirmar} disabled={enviando}>
              {enviando ? 'Guardando…' : foto ? 'Completar con foto' : 'Completar sin foto'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const InProgressOrdersTab = ({ orders, onCompleteOrder, onReleaseOrder, onPickedUp }) => {
  if (orders.length === 0) {
    return (
      <div className="text-center py-12 bg-muted rounded-lg">
        <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground font-medium">No tienes entregas en curso.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <Card key={order.id} className="p-4 border-2 border-blue-500 shadow-lg">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold text-blue-700">Pedido #{order.id.substring(0, 8)}</p>
              <p className="text-sm text-muted-foreground mt-2"><MapPin className="inline h-4 w-4 mr-1 text-blue-500" />Recoger en: <span className="font-semibold">{order.deliveries?.pickup_address || 'N/A'}</span></p>
              <p className="text-sm text-muted-foreground"><MapPin className="inline h-4 w-4 mr-1 text-green-700 dark:text-green-400" />Entregar a: <span className="font-semibold">{order.deliveries?.delivery_address || 'N/A'}</span></p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-green-700 dark:text-green-400">${Number(order.total).toLocaleString('es-CO')}</p>
              {order.payment_method === 'efectivo' && <p className="text-xs font-semibold text-white bg-blue-600 px-2 py-1 rounded-full inline-block mt-1">Cobrar en Efectivo</p>}
              {order.payment_method === 'wompi' && <p className="text-xs font-semibold text-white bg-green-700 px-2 py-1 rounded-full inline-block mt-1">Ya está pagado: no cobres</p>}
            </div>
          </div>
          <DeliveryMap delivery={order.deliveries} />
          <div className="mt-4 space-y-2">
            {/* El chat va en su propia fila para que en el celular nunca quede fuera de pantalla. */}
            <div className="[&>button]:w-full"><OrderChat orderId={order.id} status={order.status} role="domiciliario" /></div>
          <div className="flex flex-wrap justify-end items-center gap-2">
            <a href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(order.deliveries?.pickup_address || '')}&destination=${encodeURIComponent(order.deliveries?.delivery_address || '')}`} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" disabled={!order.deliveries?.pickup_address || !order.deliveries?.delivery_address}><Navigation className="h-4 w-4 mr-2" />Navegar</Button>
            </a>
            <LlamarCliente orderId={order.id} />
            {onReleaseOrder && <DevolverPedido order={order} onRelease={onReleaseOrder} />}
            {onPickedUp && order.deliveries?.status === 'Asignado' && (
              <Button size="sm" variant="outline" onClick={() => onPickedUp(order.id)}><Package className="h-4 w-4 mr-2" />Ya recogí el pedido</Button>
            )}
            <CompletarEntrega order={order} onComplete={onCompleteOrder} />
          </div>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default InProgressOrdersTab;