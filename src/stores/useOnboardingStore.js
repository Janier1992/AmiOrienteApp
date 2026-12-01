import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Estado del recorrido de bienvenida (onboarding).
 *
 * Regla principal: cada guía se muestra UNA sola vez por persona. Por eso se
 * anota como «vista» en el momento en que aparece la ventana de bienvenida, sin
 * esperar a que la persona la termine: si cierra la ventana, cambia de página o
 * cierra la app a la mitad, no se le vuelve a mostrar sola. Para repetirla está el
 * botón «Ver recorrido» (ver OnboardingController).
 *
 * La clave de «vista» es `${guía}:${userId|guest}` (ver guideKey en lib/onboarding).
 */
export const useOnboardingStore = create(
  persist(
    (set) => ({
      // Estado de pantalla (no se guarda)
      welcomeGuideId: null, // guía cuya ventana de bienvenida está abierta
      activeGuideId: null, // guía en curso
      stepIndex: 0,

      // Persistente: { [clave]: fecha ISO en que se mostró }
      seen: {},

      /** Anota la guía como vista (no se vuelve a lanzar sola). */
      markSeen: (key) => set((s) => (s.seen[key] ? s : { seen: { ...s.seen, [key]: new Date().toISOString() } })),

      openWelcome: (guideId) => set({ welcomeGuideId: guideId, activeGuideId: null, stepIndex: 0 }),
      closeWelcome: () => set({ welcomeGuideId: null }),

      startGuide: (guideId) => set({ welcomeGuideId: null, activeGuideId: guideId, stepIndex: 0 }),
      goToStep: (index) => set({ stepIndex: Math.max(0, index) }),
      stopGuide: () => set({ activeGuideId: null, welcomeGuideId: null, stepIndex: 0 }),
    }),
    {
      name: 'amioriente-onboarding-storage',
      version: 3,
      partialize: (state) => ({ seen: state.seen }),
      // v2 guardaba listas de guías completadas/saltadas sin distinguir personas.
      // Lo único que se puede conservar es que el visitante ya vio la portada.
      migrate: (persisted, version) => {
        if (version < 3) {
          const old = persisted || {};
          const vistas = [...(old.completedGuides || []), ...(old.skippedGuides || [])];
          return { seen: vistas.includes('client_home') ? { 'home:guest': new Date().toISOString() } : {} };
        }
        return persisted;
      },
    },
  ),
);
