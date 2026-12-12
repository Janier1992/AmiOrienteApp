import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Clock, Loader2, XCircle } from 'lucide-react';
import { confirmarPagoEnLinea, iniciarPagoEnLinea, leerRetornoDePago, resultadoDelPago } from '@/lib/pagosEnLinea';

const INTENTOS_MAXIMOS = 12;
const ESPERA_MS = 4000;

/** Pantalla a la que vuelve el cliente desde Wompi: confirma el pago y dice qué pasó. */
const PaymentResultPage = ({ esperaMs = ESPERA_MS } = {}) => {
  const location = useLocation();
  const { pedido, transaccion } = leerRetornoDePago(location.search);
  const [estado, setEstado] = useState('pendiente');
  const [error, setError] = useState('');
  const [reintentando, setReintentando] = useState(false);
  const intentos = useRef(0);

  useEffect(() => {
    if (!pedido) return undefined;
    let activo = true;
    let temporizador;
    const consultar = async () => {
      try {
        const r = resultadoDelPago(await confirmarPagoEnLinea(pedido, transaccion));
        if (!activo) return;
        setEstado(r);
        intentos.current += 1;
        if (r === 'pendiente' && intentos.current < INTENTOS_MAXIMOS) temporizador = setTimeout(consultar, esperaMs);
      } catch (e) {
        if (!activo) return;
        setError(e.message);
        intentos.current += 1;
        if (intentos.current < INTENTOS_MAXIMOS) temporizador = setTimeout(consultar, esperaMs);
      }
    };
    consultar();
    return () => { activo = false; clearTimeout(temporizador); };
  }, [pedido, transaccion, esperaMs]);

  const pagarDeNuevo = useCallback(async () => {
    setReintentando(true);
    try {
      window.location.assign(await iniciarPagoEnLinea(pedido));
    } catch (e) {
      setError(e.message);
      setReintentando(false);
    }
  }, [pedido]);

  const contenido = {
    aprobado: { icono: <CheckCircle className="h-12 w-12 text-green-600" />, titulo: '¡Pago recibido!', texto: 'El negocio ya tiene tu pedido y empezará a prepararlo. Puedes seguirlo desde «Mis pedidos».' },
    rechazado: { icono: <XCircle className="h-12 w-12 text-red-600" />, titulo: 'El pago no se completó', texto: 'No se te cobró nada. Tu pedido sigue reservado unos minutos: puedes intentar de nuevo con otro medio de pago.' },
    cancelado: { icono: <XCircle className="h-12 w-12 text-red-600" />, titulo: 'El pedido fue cancelado', texto: 'Pasó el tiempo para pagar o lo cancelaste. Si ya se te cobró, escríbenos y te devolvemos el dinero.' },
    pendiente: { icono: <Loader2 className="h-12 w-12 animate-spin text-primary" />, titulo: 'Confirmando tu pago…', texto: 'Estamos esperando la respuesta de tu banco. No cierres esta pantalla; puede tardar unos segundos.' },
  }[pedido ? estado : 'cancelado'];

  return (
    <>
      <Helmet><title>Resultado del pago - AmiOriente</title></Helmet>
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader className="items-center space-y-3">
            {contenido.icono}
            <CardTitle>{pedido ? contenido.titulo : 'No encontramos tu pago'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">{pedido ? contenido.texto : 'Abre «Mis pedidos» para ver el estado de tu compra.'}</p>
            {error && estado === 'pendiente' && intentos.current >= INTENTOS_MAXIMOS && (
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-2"><Clock className="h-4 w-4" /> Aún no recibimos la confirmación. Revisa «Mis pedidos» en unos minutos.</p>
            )}
            {estado === 'rechazado' && (
              <Button onClick={pagarDeNuevo} disabled={reintentando} className="w-full">
                {reintentando ? 'Abriendo el pago…' : 'Intentar pagar de nuevo'}
              </Button>
            )}
            <Button asChild variant={estado === 'rechazado' ? 'outline' : 'default'} className="w-full">
              <Link to="/cliente/dashboard?tab=pedidos">Ver mis pedidos</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default PaymentResultPage;
