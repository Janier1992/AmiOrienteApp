import React, { useState, useEffect, useCallback } from 'react';
import { Bug } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/use-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { clientErrorService } from '@/services/clientErrorService';

const ORIGEN = { error: 'Error', promesa: 'Error en segundo plano', pantalla: 'Pantalla que falló' };
const fecha = (iso) => new Date(iso).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
const veces = (n) => `${n} ${Number(n) === 1 ? 'vez' : 'veces'}`;
const personas = (n) => `${n} ${Number(n) === 1 ? 'persona' : 'personas'}`;

const ErrorFila = ({ fallo, onResuelto }) => {
  const [verDetalle, setVerDetalle] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const resolver = async () => {
    setGuardando(true);
    try {
      await clientErrorService.resolver(fallo.fingerprint);
      toast({ title: 'Marcado como resuelto', description: 'Si vuelve a ocurrir, aparecerá de nuevo.' });
      onResuelto();
    } catch (e) {
      toast({ title: 'No se pudo marcar como resuelto', description: e.message, variant: 'destructive' });
    } finally {
      setGuardando(false);
    }
  };

  const sinCuenta = Number(fallo.anonymous_occurrences) || 0;

  return (
    <div className="border rounded-lg p-4 space-y-2" data-testid="error-app">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium break-words min-w-0">{fallo.message}</p>
        <Badge variant={fallo.is_open ? 'destructive' : 'default'}>{fallo.is_open ? 'Abierto' : 'Resuelto'}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {ORIGEN[fallo.source] || fallo.source} · Pantalla: {fallo.route || '—'}
      </p>
      <p className="text-xs text-muted-foreground">
        {veces(fallo.occurrences)} · {personas(fallo.affected_users)} con cuenta
        {sinCuenta > 0 && ` y ${veces(sinCuenta)} sin sesión`}
        {fallo.roles && ` · Perfiles: ${fallo.roles}`}
      </p>
      <p className="text-xs text-muted-foreground">
        Primera vez: {fecha(fallo.first_seen)} · Última: {fecha(fallo.last_seen)}
        {fallo.last_app_version && ` · Versión ${fallo.last_app_version}`}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setVerDetalle((v) => !v)}>
          {verDetalle ? 'Ocultar detalle técnico' : 'Ver detalle técnico'}
        </Button>
        {fallo.is_open && (
          <Button size="sm" disabled={guardando} onClick={resolver}>
            {guardando ? 'Guardando...' : 'Marcar resuelto'}
          </Button>
        )}
      </div>
      {verDetalle && (
        <div className="space-y-1">
          {fallo.last_user_agent && <p className="text-xs text-muted-foreground break-words">Navegador: {fallo.last_user_agent}</p>}
          <pre className="max-h-56 overflow-auto rounded-md border bg-muted/30 p-3 text-xs whitespace-pre-wrap break-words">
            {fallo.last_stack || 'Sin traza disponible.'}
          </pre>
        </div>
      )}
    </div>
  );
};

/**
 * Errores que vieron las personas usuarias en la app publicada, agrupados por mensaje
 * y pantalla. Sirve para detectar fallos durante el piloto antes de que llegue una queja.
 */
const ClientErrorsPanel = () => {
  const [fallos, setFallos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [verResueltos, setVerResueltos] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setFallos(await clientErrorService.listar({ soloAbiertos: !verResueltos }));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [verResueltos]);

  useEffect(() => { cargar(); }, [cargar]);

  const abiertos = fallos.filter((f) => f.is_open).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Bug className="h-5 w-5" /> Errores de la app</CardTitle>
        <CardDescription>
          {abiertos} {abiertos === 1 ? 'error abierto' : 'errores abiertos'} que vieron las personas al usar la app. Se borran a los 30 días.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setVerResueltos((v) => !v)}>
            {verResueltos ? 'Ocultar resueltos' : 'Mostrar también los resueltos'}
          </Button>
          <Button size="sm" variant="outline" onClick={cargar} disabled={cargando}>Actualizar</Button>
        </div>
        {cargando && <LoadingSpinner />}
        {!cargando && error && (
          <div className="text-center py-6 space-y-2">
            <p className="text-sm text-destructive">No pudimos cargar los errores: {error}</p>
            <Button size="sm" variant="outline" onClick={cargar}>Reintentar</Button>
          </div>
        )}
        {!cargando && !error && fallos.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">No hay errores {verResueltos ? '' : 'abiertos '}registrados.</p>
        )}
        {!cargando && !error && fallos.map((f) => <ErrorFila key={f.fingerprint} fallo={f} onResuelto={cargar} />)}
      </CardContent>
    </Card>
  );
};

export default ClientErrorsPanel;
