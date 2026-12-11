import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MailCheck, MailWarning } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';
import { buildAuthRedirectUrl } from '@/lib/authRoutes';
import { ENLACE_INICIAL, MENSAJE_ENLACE_VENCIDO } from '@/lib/authLinks';
import { leerDestinoPostAuth } from '@/lib/postAuthRedirect';

const TIPOS_CONFIRMACION = ['signup', 'email', 'invite'];

const AuthConfirmation = () => {
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmada, setConfirmada] = useState(false);
  const [fallo, setFallo] = useState(ENLACE_INICIAL.error !== null);
  const llevaTokenHash = Boolean(ENLACE_INICIAL.tokenHash) && TIPOS_CONFIRMACION.includes(ENLACE_INICIAL.tipo);

  const confirmar = async () => {
    setEnviando(true);
    const { error } = await supabase.auth.verifyOtp({ token_hash: ENLACE_INICIAL.tokenHash, type: ENLACE_INICIAL.tipo === 'email' ? 'email' : 'signup' });
    setEnviando(false);
    if (error) setFallo(true); else setConfirmada(true);
  };

  const reenviar = async (e) => {
    e.preventDefault();
    if (!correo.trim()) return;
    setEnviando(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email: correo.trim(), options: { emailRedirectTo: buildAuthRedirectUrl('/auth/confirm') } });
    setEnviando(false);
    toast(error
      ? { title: 'No pudimos reenviar el correo', description: 'Espera unos minutos e inténtalo de nuevo. Si tu cuenta ya está confirmada, inicia sesión.', variant: 'destructive' }
      : { title: 'Correo enviado', description: 'Revisa tu bandeja de entrada (y el spam) y abre el enlace nuevo.' });
  };

  let icono = <MailCheck className="h-10 w-10 text-primary" />;
  let titulo = '¡Casi listo!';
  let contenido = (
    <>
      <p className="text-muted-foreground text-lg">Hemos enviado un correo de confirmación a tu dirección de email.</p>
      <p className="text-muted-foreground">Por favor, haz clic en el enlace del correo para activar tu cuenta y poder iniciar sesión.</p>
      <p className="text-sm text-muted-foreground">(Si no lo encuentras, revisa tu carpeta de spam)</p>
    </>
  );

  if (confirmada) {
    titulo = '¡Cuenta confirmada!';
    contenido = (
      <>
        <p className="text-muted-foreground text-lg">
          {leerDestinoPostAuth() ? 'Inicia sesión y continuarás con tu compra.' : 'Ya puedes iniciar sesión.'}
        </p>
        <Button asChild className="mt-2 w-full max-w-xs mx-auto"><Link to="/cliente/login">Iniciar sesión</Link></Button>
      </>
    );
  } else if (fallo) {
    icono = <MailWarning className="h-10 w-10 text-primary" />;
    titulo = 'Este enlace ya no sirve';
    contenido = (
      <>
        <p className="text-muted-foreground">{MENSAJE_ENLACE_VENCIDO}</p>
        <p className="text-sm text-muted-foreground">Si tu cuenta ya quedó confirmada, simplemente inicia sesión. Si no, te enviamos un enlace nuevo:</p>
        <form onSubmit={reenviar} className="space-y-3">
          <Input type="email" placeholder="Tu correo" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
          <Button type="submit" className="w-full" disabled={enviando}>{enviando ? 'Enviando...' : 'Reenviar correo de confirmación'}</Button>
        </form>
      </>
    );
  } else if (llevaTokenHash) {
    titulo = 'Confirma tu cuenta';
    contenido = (
      <>
        <p className="text-muted-foreground">Toca el botón para activar tu cuenta.</p>
        <Button className="w-full max-w-xs mx-auto" onClick={confirmar} disabled={enviando}>{enviando ? 'Confirmando...' : 'Confirmar mi cuenta'}</Button>
      </>
    );
  }

  return (
    <div className="min-h-screen hero-gradient flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="w-full max-w-md text-center">
        <Card className="bg-card text-card-foreground border-border shadow-2xl">
          <CardHeader>
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">{icono}</div>
            <CardTitle className="text-3xl font-bold">{titulo}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {contenido}
            {!confirmada && (
              <Button asChild variant={fallo ? 'outline' : 'default'} className="mt-6 w-full max-w-xs mx-auto">
                <Link to="/">Volver al inicio</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default AuthConfirmation;
