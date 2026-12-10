import React, { useState, useEffect, useCallback } from 'react';
import { Users, Trash2, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { adminService, PEDIDOS_ACTIVOS } from '@/services/adminService';

const ROL = {
  cliente: 'Cliente', customer: 'Cliente', tienda: 'Negocio', cultivador: 'Negocio', servicio: 'Negocio',
  domiciliario: 'Domiciliario', admin: 'Administrador',
};
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-CO') : '—');
const pedidos = (n) => `${n} ${Number(n) === 1 ? 'pedido sin terminar' : 'pedidos sin terminar'}`;

const resumenBorrado = (r) => {
  const partes = [];
  if (r?.stores_deleted) partes.push(`${r.stores_deleted} ${r.stores_deleted === 1 ? 'negocio' : 'negocios'}`);
  if (r?.orders_deleted) partes.push(`${r.orders_deleted} ${r.orders_deleted === 1 ? 'pedido' : 'pedidos'}`);
  if (r?.deliveries_released) partes.push(`${r.deliveries_released} ${r.deliveries_released === 1 ? 'entrega liberada' : 'entregas liberadas'} para otro domiciliario`);
  return partes.length ? `También se eliminó: ${partes.join(', ')}.` : 'No tenía más datos asociados.';
};

/**
 * Cuentas registradas en la plataforma (clientes, negocios, domiciliarios y accesos que
 * quedaron sin perfil) con la opción de eliminarlas por completo: la cuenta de acceso y
 * todo lo ligado, sin dejar registro. Así el correo puede volver a registrarse.
 */
const AccountsPanel = () => {
  const [cuentas, setCuentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [terminoActivo, setTerminoActivo] = useState('');
  const [aEliminar, setAEliminar] = useState(null);
  const [confirmacion, setConfirmacion] = useState('');
  const [eliminando, setEliminando] = useState(false);
  const [pedidosActivos, setPedidosActivos] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setCuentas(await adminService.listarCuentas(terminoActivo));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [terminoActivo]);

  useEffect(() => { cargar(); }, [cargar]);

  const abrir = (cuenta) => {
    setAEliminar(cuenta);
    setConfirmacion('');
    setPedidosActivos(false);
  };
  const cerrar = () => { if (!eliminando) setAEliminar(null); };

  // Se confirma escribiendo el correo (o «ELIMINAR» si el acceso no tiene correo).
  const palabraClave = aEliminar?.email || 'ELIMINAR';
  const confirmado = confirmacion.trim().toLowerCase() === palabraClave.toLowerCase();

  const eliminar = async (forzar = false) => {
    setEliminando(true);
    try {
      const resultado = await adminService.eliminarCuenta(aEliminar.id, { forzar });
      toast({ title: 'Cuenta eliminada', description: `${palabraClave}. ${resumenBorrado(resultado)}` });
      setAEliminar(null);
      await cargar();
    } catch (e) {
      if (e.message?.startsWith(PEDIDOS_ACTIVOS)) {
        setPedidosActivos(true);
      } else {
        toast({ title: 'No se pudo eliminar la cuenta', description: e.message, variant: 'destructive' });
      }
    } finally {
      setEliminando(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Cuentas registradas</CardTitle>
        <CardDescription>
          Todas las cuentas de acceso. Eliminar una cuenta borra también sus negocios, pedidos y datos, y libera el correo para volver a registrarse.
        </CardDescription>
        <form
          className="flex flex-wrap gap-2 pt-2"
          onSubmit={(e) => { e.preventDefault(); setTerminoActivo(busqueda); }}
        >
          <Input
            placeholder="Buscar por correo, nombre, negocio o perfil..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="max-w-sm"
            aria-label="Buscar cuentas"
          />
          <Button type="submit" size="sm" variant="outline">Buscar</Button>
          <Button type="button" size="sm" variant="outline" onClick={cargar} disabled={cargando}>Actualizar</Button>
        </form>
      </CardHeader>
      <CardContent className="space-y-3">
        {cargando && <LoadingSpinner />}
        {!cargando && error && (
          <div className="text-center py-6 space-y-2">
            <p className="text-sm text-destructive">No pudimos cargar las cuentas: {error}</p>
            <Button size="sm" variant="outline" onClick={cargar}>Reintentar</Button>
          </div>
        )}
        {!cargando && !error && cuentas.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">No se encontraron cuentas.</p>
        )}
        {!cargando && !error && cuentas.map((c) => (
          <div key={c.id} className="border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3" data-testid="cuenta">
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium break-all">{c.email || 'Sin correo'}</p>
              <p className="text-xs text-muted-foreground">
                {c.full_name || 'Sin nombre'} · Registrada: {fecha(c.created_at)} · Último ingreso: {fecha(c.last_sign_in_at)}
              </p>
              {c.stores && <p className="text-xs text-muted-foreground break-words">Negocios: {c.stores}</p>}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant={c.role === 'admin' ? 'default' : 'secondary'}>{ROL[c.role] || c.role || 'Sin perfil'}</Badge>
                {!c.has_profile && <Badge variant="destructive">Acceso sin perfil</Badge>}
                {Number(c.open_orders) > 0 && <Badge variant="outline">{pedidos(c.open_orders)}</Badge>}
              </div>
            </div>
            {c.role !== 'admin' && (
              <Button size="sm" variant="destructive" onClick={() => abrir(c)}>
                <Trash2 className="h-4 w-4 mr-1" /> Eliminar
              </Button>
            )}
          </div>
        ))}
      </CardContent>

      <Dialog open={!!aEliminar} onOpenChange={(abierto) => !abierto && cerrar()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar cuenta</DialogTitle>
            <DialogDescription>
              Se borrará de forma definitiva y no se puede deshacer: la cuenta, su perfil y todo lo que dependa de ella
              (negocios con sus productos y pedidos, pedidos como cliente, declaraciones y fotos de domiciliario, chats y errores).
              No queda ningún registro.
            </DialogDescription>
          </DialogHeader>
          {aEliminar && (
            <div className="space-y-3">
              <p className="text-sm font-medium break-all">{aEliminar.email || 'Acceso sin correo'}</p>
              {pedidosActivos && (
                <p className="text-sm rounded-md border border-destructive/40 bg-destructive/5 p-3" role="alert">
                  Esta cuenta tiene pedidos sin terminar. Si continúas se eliminarán junto con la cuenta (y un domiciliario
                  con un pedido en curso lo libera para otro).
                </p>
              )}
              <label className="text-sm block space-y-1">
                <span>Para confirmar, escribe <strong className="break-all">{palabraClave}</strong></span>
                <Input
                  value={confirmacion}
                  onChange={(e) => setConfirmacion(e.target.value)}
                  autoComplete="off"
                  aria-label="Confirmación"
                />
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={cerrar} disabled={eliminando}>Cancelar</Button>
            <Button variant="destructive" disabled={!confirmado || eliminando} onClick={() => eliminar(pedidosActivos)}>
              {eliminando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {pedidosActivos ? 'Eliminar de todos modos' : 'Eliminar definitivamente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default AccountsPanel;
