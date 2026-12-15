import React, { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useOnboardingStore } from '@/stores/useOnboardingStore';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { supabase } from '@/lib/customSupabaseClient';
import { GUIDE_ANCHOR, GUIDE_WELCOME } from '@/data/onboardingGuides';
import { getHomeRouteForUser } from '@/lib/authRoutes';
import { ONBOARDING_REPLAY_EVENT, buildAccountSeen, findVisibleTarget, guideForPath, guideKey, seenInAccount, shouldAutoStart } from '@/lib/onboarding';
import { OnboardingTour } from './OnboardingTour';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/** Ventana de bienvenida de la guía que corresponda. */
export function OnboardingWelcome() {
  const welcomeGuideId = useOnboardingStore((s) => s.welcomeGuideId);
  const closeWelcome = useOnboardingStore((s) => s.closeWelcome);
  const startGuide = useOnboardingStore((s) => s.startGuide);
  const info = welcomeGuideId ? GUIDE_WELCOME[welcomeGuideId] : null;
  if (!info) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && closeWelcome()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-3 rounded-full bg-primary/10 p-4">
            <Compass className="h-8 w-8 text-primary" aria-hidden="true" />
          </div>
          <DialogTitle className="text-center text-xl font-bold">{info.title}</DialogTitle>
          <DialogDescription className="mt-1 text-center text-base">{info.message}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-center">
          <Button variant="ghost" onClick={closeWelcome} className="w-full sm:w-auto">Ahora no</Button>
          <Button onClick={() => startGuide(welcomeGuideId)} className="w-full sm:w-auto">{info.action}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Con sesión iniciada, también se anota en la cuenta para no repetir la guía en otro
 * celular o si se borran los datos del navegador. Si falla (sin red, sesión vencida),
 * queda el registro local y no se interrumpe nada.
 */
function recordarEnLaCuenta(user, guideId) {
  if (!user?.id || seenInAccount(user, guideId)) return;
  const onboarding_seen = buildAccountSeen(user, useOnboardingStore.getState().seen);
  Promise.resolve(supabase.auth.updateUser({ data: { onboarding_seen } })).catch(() => {});
}

/**
 * Espera a que la pantalla esté lista (el elemento ancla se ve) y abre la ventana
 * de bienvenida. Anota la guía como vista en ese momento: así aparece una sola vez.
 * Devuelve una función que cancela la espera.
 */
function abrirCuandoEsteLista(guideId, user) {
  let cancelado = false;
  let timer;
  let intentos = 0;
  const intentar = () => {
    if (cancelado) return;
    const estado = useOnboardingStore.getState();
    if (estado.welcomeGuideId || estado.activeGuideId) return;
    if (findVisibleTarget(GUIDE_ANCHOR[guideId])) {
      estado.markSeen(guideKey(guideId, user?.id));
      estado.openWelcome(guideId);
      recordarEnLaCuenta(user, guideId);
    } else if (++intentos < 24) {
      timer = setTimeout(intentar, 250); // hasta ~6 s por si la pantalla tarda en cargar
    }
  };
  timer = setTimeout(intentar, 600);
  return () => {
    cancelado = true;
    clearTimeout(timer);
  };
}

/**
 * Decide cuándo mostrar cada recorrido:
 *  - Portada, sin sesión: una vez por dispositivo.
 *  - Panel de cliente, negocio o domiciliario: una vez por cuenta, la primera vez que entra.
 *  - «Ver recorrido»: lo repite a pedido de la persona.
 */
export function OnboardingController() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const pathnameRef = useRef(pathname);
  const repetirAlLlegar = useRef(false);
  const cancelarReplay = useRef(null);
  pathnameRef.current = pathname;

  // La ventana de bienvenida pertenece a una pantalla: si la persona cambia de ruta, se cierra
  // (así no queda tapando el formulario de ingreso o de registro).
  useEffect(() => {
    const { welcomeGuideId, closeWelcome } = useOnboardingStore.getState();
    if (welcomeGuideId && guideForPath(pathname) !== welcomeGuideId) closeWelcome();
  }, [pathname]);

  // Lanzamiento automático al entrar a una pantalla con guía.
  useEffect(() => {
    const guideId = guideForPath(pathname);
    if (!guideId || authLoading) return undefined;
    const repetir = repetirAlLlegar.current;
    const seen = useOnboardingStore.getState().seen;
    if (!repetir && !shouldAutoStart({ guideId, user, authLoading, seen })) return undefined;
    repetirAlLlegar.current = false;
    return abrirCuandoEsteLista(guideId, user);
  }, [pathname, user?.id, authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Botón «Ver recorrido»: repite la guía de la pantalla actual; si esta no tiene, lleva al inicio.
  const repetir = useCallback(() => {
    const guideId = guideForPath(pathnameRef.current);
    cancelarReplay.current?.();
    if (guideId) {
      cancelarReplay.current = abrirCuandoEsteLista(guideId, user);
      return;
    }
    repetirAlLlegar.current = true;
    navigate(user ? getHomeRouteForUser(user) : '/');
  }, [navigate, user]);

  useEffect(() => {
    window.addEventListener(ONBOARDING_REPLAY_EVENT, repetir);
    return () => {
      window.removeEventListener(ONBOARDING_REPLAY_EVENT, repetir);
      cancelarReplay.current?.();
    };
  }, [repetir]);

  return (
    <>
      <OnboardingWelcome />
      <OnboardingTour />
    </>
  );
}
