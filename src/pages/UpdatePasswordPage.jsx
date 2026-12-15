import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Lock, KeyRound, MailWarning } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { getPasswordError, PASSWORD_HINT } from '@/lib/passwordPolicy';
import { ENLACE_INICIAL, MENSAJE_ENLACE_VENCIDO } from '@/lib/authLinks';

// Tiempo que se espera a que Supabase termine de leer el enlace antes de darlo por inválido.
const ESPERA_MS = 4000;

const UpdatePasswordPage = () => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // verificando | confirmar (enlace con token_hash) | listo | invalido
  const [estado, setEstado] = useState('verificando');
  const [motivo, setMotivo] = useState(ENLACE_INICIAL.error === 'vencido' ? MENSAJE_ENLACE_VENCIDO : '');
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const llevaTokenHash = Boolean(ENLACE_INICIAL.tokenHash) && ENLACE_INICIAL.tipo === 'recovery';

  // Cuando hay sesión (la de recuperación) se muestra el formulario. Antes NO se juzga el enlace: Supabase
  // lo lee y borra de la dirección de forma asíncrona, y decir «inválido» demasiado pronto era el error.
  useEffect(() => {
    if (session) { setEstado('listo'); return undefined; }
    if (authLoading) return undefined;
    if (llevaTokenHash) { setEstado('confirmar'); return undefined; }
    if (ENLACE_INICIAL.error) { setEstado('invalido'); return undefined; }
    const t = setTimeout(() => setEstado((e) => (e === 'verificando' ? 'invalido' : e)), ESPERA_MS);
    return () => clearTimeout(t);
  }, [session, authLoading, llevaTokenHash]);

  const confirmarEnlace = async () => {
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ token_hash: ENLACE_INICIAL.tokenHash, type: 'recovery' });
    setLoading(false);
    if (error) {
      setMotivo(MENSAJE_ENLACE_VENCIDO);
      setEstado('invalido');
    } else {
      setEstado('listo');
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();

    const passwordError = getPasswordError(password);
    if (passwordError) {
      toast({ title: 'Contraseña insegura', description: passwordError, variant: 'destructive' });
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      toast({ title: 'Error al actualizar', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: '¡Contraseña actualizada!', description: 'Tu contraseña ha sido cambiada con éxito. Por favor, inicia sesión.' });
      await supabase.auth.signOut();
      navigate('/cliente/login');
    }
  };

  const tarjeta = (icono, titulo, descripcion, contenido) => (
    <div className="min-h-screen auth-gradient flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="w-full max-w-md">
        <Card className="w-full bg-card text-card-foreground border-border">
          <CardHeader className="text-center pb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">{icono}</div>
            <CardTitle as="h1" className="text-2xl font-bold">{titulo}</CardTitle>
            <CardDescription>{descripcion}</CardDescription>
          </CardHeader>
          <CardContent>{contenido}</CardContent>
        </Card>
      </motion.div>
    </div>
  );

  if (estado === 'invalido') {
    return tarjeta(
      <MailWarning className="h-8 w-8 text-primary" />,
      'Este enlace ya no sirve',
      motivo || MENSAJE_ENLACE_VENCIDO,
      <Button className="w-full" onClick={() => navigate('/recuperar-contrasena')}>Pedir un enlace nuevo</Button>,
    );
  }

  if (estado === 'confirmar') {
    return tarjeta(
      <KeyRound className="h-8 w-8 text-primary" />,
      'Restablecer contraseña',
      'Toca el botón para continuar y crear tu nueva contraseña.',
      <Button className="w-full" onClick={confirmarEnlace} disabled={loading}>{loading ? 'Verificando...' : 'Continuar'}</Button>,
    );
  }

  if (estado === 'verificando') {
    return tarjeta(
      <KeyRound className="h-8 w-8 text-primary" />,
      'Verificando tu enlace…',
      'Un momento, estamos validando tu enlace de recuperación.',
      null,
    );
  }

  return tarjeta(
    <KeyRound className="h-8 w-8 text-primary" />,
    'Crea tu Nueva Contraseña',
    'Ingresa una nueva contraseña segura para tu cuenta.',
    <form onSubmit={handleUpdatePassword} className="space-y-6">
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        <Input type="password" name="password" placeholder="Nueva Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required className="pl-10" />
      </div>
      <p className="text-xs text-muted-foreground -mt-2">{PASSWORD_HINT}</p>
      <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Actualizando...' : 'Actualizar Contraseña'}</Button>
    </form>,
  );
};

export default UpdatePasswordPage;
