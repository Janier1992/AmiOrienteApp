import React, { useEffect, useRef, useState } from 'react';
    import { motion } from 'framer-motion';
    import { Link, useNavigate } from 'react-router-dom';
    import { Button } from '@/components/ui/button';
    import { Input } from '@/components/ui/input';
    import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import VolverAlInicio from '@/components/shared/VolverAlInicio';
    import { Truck, User, Mail, Phone, Lock, MapPin } from 'lucide-react';
import LegalConsent from '@/components/auth/LegalConsent';
import { LEGAL_VERSION } from '@/config/legal';
import DriverDeclarationForm from '@/components/delivery/DriverDeclarationForm';
import { driverDeclarationService } from '@/services/driverDeclarationService';
import { emptyDeclaration, validateDeclarationData, validateDeclarationSigning } from '@/lib/driverDeclaration';
import { toast } from '@/components/ui/use-toast';
    import { useAuth } from '@/contexts/SupabaseAuthContext';
import { supabase } from '@/lib/customSupabaseClient';
import { olvidarDispositivo } from '@/lib/pushNotifications';
import { limpiarCachesDeDatos } from '@/lib/limpiarCaches';
    import { getPasswordError, PASSWORD_HINT } from '@/lib/passwordPolicy';
    import { buildAuthRedirectUrl, getHomeRouteForUser, isExistingUserResponse } from '@/lib/authRoutes';

    // Pasos del registro: el formulario es largo, así que se muestra por partes (menos abandono en el celular).
    const PASOS = [
      { id: 'datos', titulo: 'Tus datos' },
      { id: 'documentos', titulo: 'Documentos y vehículo' },
      { id: 'declaracion', titulo: 'Declaración y firma' },
      { id: 'confirmar', titulo: 'Confirmar' },
    ];
    const ULTIMO_PASO = PASOS.length - 1;

    const DeliveryRegister = () => {
      const [paso, setPaso] = useState(0);
      const tituloPasoRef = useRef(null);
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

      // Mensaje de error del paso indicado (null si está completo). Mismas reglas de siempre, repartidas por paso.
      const errorDelPaso = (n) => {
        if (n === 0) {
          if (['name', 'email', 'phone', 'address', 'password'].some((field) => !formData[field])) {
            return { title: 'Error de validación', description: 'Por favor completa todos los campos.' };
          }
          const passwordError = getPasswordError(formData.password);
          if (passwordError) return { title: 'Contraseña insegura', description: passwordError };
        }
        if (n === 1) {
          const e1 = validateDeclarationData(declaration);
          if (e1) return { title: 'Revisa tus documentos', description: e1 };
        }
        if (n === 2) {
          const e2 = validateDeclarationSigning(declaration, signature);
          if (e2) return { title: 'Revisa tu declaración', description: e2 };
        }
        return null;
      };

      const irAlPaso = (n) => setPaso(Math.max(0, Math.min(ULTIMO_PASO, n)));

      const siguiente = () => {
        const problema = errorDelPaso(paso);
        if (problema) {
          toast({ ...problema, variant: 'destructive' });
          return;
        }
        irAlPaso(paso + 1);
      };

      // Al cambiar de paso se sube al inicio y se lee el título del nuevo paso (lectores de pantalla).
      useEffect(() => {
        if (paso === 0) return;
        if (typeof window.scrollTo === 'function') { try { window.scrollTo({ top: 0 }); } catch { /* sin desplazamiento */ } }
        tituloPasoRef.current?.focus();
      }, [paso]);

      const handleRegister = async (e) => {
        e.preventDefault();

        // «Enter» en un campo avanza de paso; solo en el último paso se crea la cuenta.
        if (paso < ULTIMO_PASO) { siguiente(); return; }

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

        // Revisión completa por si algo cambió al volver atrás.
        for (const n of [0, 1, 2]) {
          const problema = errorDelPaso(n);
          if (problema) {
            irAlPaso(n);
            toast({ ...problema, variant: 'destructive' });
            return;
          }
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
              <VolverAlInicio />
            </div>

            <Card className="w-full bg-card text-card-foreground border-border">
              <CardHeader className="text-center pb-6">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Truck className="h-8 w-8 text-primary" />
                </div>
                <CardTitle as="h1" className="text-2xl font-bold">Únete como Domiciliario</CardTitle>
                <CardDescription>Regístrate para empezar a hacer entregas.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRegister} className="space-y-4" noValidate>
                  <div className="space-y-2" aria-live="polite">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Paso {paso + 1} de {PASOS.length}</span>
                      <span>{PASOS[paso].titulo}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label="Avance del registro"
                      aria-valuemin={1}
                      aria-valuemax={PASOS.length}
                      aria-valuenow={paso + 1}
                      aria-valuetext={`Paso ${paso + 1} de ${PASOS.length}: ${PASOS[paso].titulo}`}
                    >
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((paso + 1) / PASOS.length) * 100}%` }} />
                    </div>
                    <h2 ref={tituloPasoRef} tabIndex={-1} className="text-lg font-semibold outline-none">{PASOS[paso].titulo}</h2>
                  </div>

                  <div className={paso === 0 ? 'space-y-4' : 'hidden'}>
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
                  </div>

                  <div className={paso === 1 ? 'space-y-4' : 'hidden'}>
                    <DriverDeclarationForm section="datos" fullName={formData.name} value={declaration} onChange={setDeclaration} signature={signature} onSignatureChange={setSignature} />
                  </div>

                  <div className={paso === 2 ? 'space-y-4' : 'hidden'}>
                    <DriverDeclarationForm section="firma" fullName={formData.name} value={declaration} onChange={setDeclaration} signature={signature} onSignatureChange={setSignature} />
                  </div>

                  <div className={paso === 3 ? 'space-y-4' : 'hidden'}>
                    <p className="text-sm text-muted-foreground">
                      Último paso: acepta los términos para crear tu cuenta. Podrás volver atrás para corregir cualquier dato.
                    </p>
                    <LegalConsent accepted={acceptedLegal} onAcceptedChange={setAcceptedLegal} />
                  </div>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    {paso > 0 && (
                      <Button type="button" variant="outline" className="min-h-[44px] sm:w-auto" onClick={() => irAlPaso(paso - 1)} disabled={loading}>
                        Atrás
                      </Button>
                    )}
                    {paso < ULTIMO_PASO && (
                      <Button type="button" className="min-h-[44px] sm:ml-auto sm:w-auto" onClick={siguiente}>
                        Siguiente
                      </Button>
                    )}
                    <Button type="submit" className={paso === ULTIMO_PASO ? 'min-h-[44px] w-full sm:ml-auto sm:w-auto' : 'hidden'} disabled={loading || !acceptedLegal || !signature}>
                      {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
                    </Button>
                  </div>
                </form>
                <div className="mt-6 text-center text-sm">
                  <p className="text-muted-foreground">
                    ¿Ya tienes una cuenta?{' '}
                    <Link to="/domiciliario/login" className="inline-flex min-h-[44px] items-center font-semibold text-primary hover:text-primary/80">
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