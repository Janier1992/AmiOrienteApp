import React, { useState } from 'react';
    import { motion } from 'framer-motion';
    import { Link, useNavigate } from 'react-router-dom';
    import { Button } from '@/components/ui/button';
    import { Input } from '@/components/ui/input';
    import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
    import { Truck, ArrowLeft, User, Mail, Phone, Lock, MapPin } from 'lucide-react';
import LegalConsent from '@/components/auth/LegalConsent';
import { LEGAL_VERSION } from '@/config/legal';
import DriverDeclarationForm from '@/components/delivery/DriverDeclarationForm';
import { driverDeclarationService } from '@/services/driverDeclarationService';
import { emptyDeclaration, validateDeclaration } from '@/lib/driverDeclaration';
import { toast } from '@/components/ui/use-toast';
    import { useAuth } from '@/contexts/SupabaseAuthContext';
import { supabase } from '@/lib/customSupabaseClient';
import { olvidarDispositivo } from '@/lib/pushNotifications';
import { limpiarCachesDeDatos } from '@/lib/limpiarCaches';
    import { getPasswordError, PASSWORD_HINT } from '@/lib/passwordPolicy';
    import { buildAuthRedirectUrl, getHomeRouteForUser, isExistingUserResponse } from '@/lib/authRoutes';

    const DeliveryRegister = () => {
      const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        address: '',
        password: ''
      });
      const [loading, setLoading] = useState(false);
      const [acceptedLegal, setAcceptedLegal] = useState(false);
      const [declaration, setDeclaration] = useState(emptyDeclaration);
      const [signature, setSignature] = useState(null);
      const navigate = useNavigate();
      const { signUp, session: sesionActiva } = useAuth();
      
            const handleInputChange = (e) => {
        setFormData({
          ...formData,
          [e.target.name]: e.target.value
        });
      };

      const handleRegister = async (e) => {
        e.preventDefault();

        const requiredFields = ['name', 'email', 'phone', 'address', 'password'];
        if (requiredFields.some(field => !formData[field])) {
          toast({
            title: "Error de validación",
            description: "Por favor completa todos los campos.",
            variant: "destructive"
          });
          return;
        }

        if (!acceptedLegal) {
          toast({
            title: "Falta tu autorización",
            description: "Debes aceptar los Términos y la Política de Privacidad para crear la cuenta.",
            variant: "destructive"
          });
          return;
        }

        const declarationError = validateDeclaration(declaration, signature);
        if (declarationError) {
          toast({ title: "Revisa tu declaración", description: declarationError, variant: "destructive" });
          return;
        }

        const passwordError = getPasswordError(formData.password);
        if (passwordError) {
          toast({
            title: "Contraseña insegura",
            description: passwordError,
            variant: "destructive"
          });
          return;
        }

        setLoading(true);

        // Si este navegador aún tiene una sesión abierta (de un cliente, un negocio u otro domiciliario), se cierra
        // antes de registrar: con esa sesión el servidor tomaba la declaración como de OTRA persona y la rechazaba
        // («Solo un domiciliario puede firmar esta declaración»), y la cuenta nueva quedaba mezclada con la anterior.
        if (sesionActiva) {
          try { await olvidarDispositivo(); } catch { /* sin avisos push que olvidar */ }
          await supabase.auth.signOut({ scope: 'local' });
          limpiarCachesDeDatos();
        }

        // 1) Se firma y guarda la declaración (queda como soporte para administración);
        // 2) al crear la cuenta, el servidor la vincula con este identificador y el correo.
        let declarationId;
        try {
          declarationId = await driverDeclarationService.firmar({
            email: formData.email,
            fullName: formData.name,
            values: declaration,
            signature,
          });
        } catch (err) {
          setLoading(false);
          toast({ title: "No se pudo guardar tu declaración", description: err.message, variant: "destructive" });
          return;
        }

        const { user: newUser, session, error } = await signUp(formData.email, formData.password, {
          data: {
            full_name: formData.name,
            phone: formData.phone,
            address: formData.address,
            role: 'domiciliario',
            accepted_terms: true,
            driver_independent_declared: true,
            declaration_id: declarationId,
            legal_version: LEGAL_VERSION
          },
          emailRedirectTo: buildAuthRedirectUrl('/auth/confirm')
        });
        setLoading(false);

        if (error) return; // signUp ya mostró el error

        if (isExistingUserResponse(newUser)) {
          toast({
            title: "Correo ya registrado",
            description: "Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña.",
            variant: "destructive"
          });
          return;
        }

        if (session) {
          // La confirmación por correo está desactivada: el usuario ya tiene sesión.
          toast({ title: "¡Cuenta creada!", description: "Bienvenido a AmiOriente." });
          navigate(getHomeRouteForUser(newUser));
          return;
        }

        toast({
          title: "¡Revisa tu correo!",
          description: "Te hemos enviado un enlace para confirmar tu cuenta.",
        });
        navigate('/auth/confirm');
      };

      return (
        <div className="min-h-screen auth-gradient flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-2xl"
          >
            <div className="text-center mb-8">
              <Link to="/" className="inline-flex items-center text-primary hover:text-primary/80 transition-colors font-semibold">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Volver al inicio
              </Link>
            </div>

            <Card className="w-full bg-card text-card-foreground border-border">
              <CardHeader className="text-center pb-6">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Truck className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="text-2xl font-bold">Únete como Domiciliario</CardTitle>
                <CardDescription>Regístrate para empezar a hacer entregas.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRegister} className="space-y-4">
                  {sesionActiva && (
                    <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="status">
                      Tienes una sesión abierta en este navegador. Al crear la cuenta de domiciliario se cerrará esa sesión.
                    </p>
                  )}
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input type="text" name="name" placeholder="Nombre Completo" value={formData.name} onChange={handleInputChange} required className="pl-10" />
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input type="email" name="email" placeholder="Correo Electrónico" value={formData.email} onChange={handleInputChange} required className="pl-10" />
                  </div>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input type="tel" name="phone" placeholder="Teléfono" value={formData.phone} onChange={handleInputChange} required className="pl-10" />
                  </div>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input type="text" name="address" placeholder="Dirección de Residencia" value={formData.address} onChange={handleInputChange} required className="pl-10" />
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input type="password" name="password" placeholder="Contraseña segura" value={formData.password} onChange={handleInputChange} required className="pl-10" />
                  </div>

                  <p className="text-xs text-muted-foreground -mt-2">{PASSWORD_HINT}</p>
                  <DriverDeclarationForm fullName={formData.name} value={declaration} onChange={setDeclaration} signature={signature} onSignatureChange={setSignature} />
                  <LegalConsent accepted={acceptedLegal} onAcceptedChange={setAcceptedLegal} />
                  <Button type="submit" className="w-full" disabled={loading || !acceptedLegal || !signature}>
                    {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
                  </Button>
                </form>
                <div className="mt-6 text-center text-sm">
                  <p className="text-muted-foreground">
                    ¿Ya tienes una cuenta?{' '}
                    <Link to="/domiciliario/login" className="font-semibold text-primary hover:text-primary/80">
                      Inicia sesión aquí
                    </Link>
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      );
    };

    export default DeliveryRegister;