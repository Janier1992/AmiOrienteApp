import { describe, it, expect, beforeEach } from 'vitest';
import { useOnboardingStore } from '../useOnboardingStore';

beforeEach(() => {
  localStorage.clear();
  useOnboardingStore.setState({ seen: {}, welcomeGuideId: null, activeGuideId: null, stepIndex: 0 });
});

describe('useOnboardingStore', () => {
  it('markSeen anota la guía una sola vez (no cambia la fecha original)', () => {
    const { markSeen } = useOnboardingStore.getState();
    markSeen('home:guest');
    const primera = useOnboardingStore.getState().seen['home:guest'];
    expect(primera).toBeTruthy();
    markSeen('home:guest');
    expect(useOnboardingStore.getState().seen['home:guest']).toBe(primera);
  });
  it('lo visto se guarda en el almacenamiento del navegador; el estado de pantalla no', () => {
    const s = useOnboardingStore.getState();
    s.markSeen('store_dashboard:u1');
    s.openWelcome('store_dashboard');
    const guardado = JSON.parse(localStorage.getItem('amioriente-onboarding-storage'));
    expect(Object.keys(guardado.state.seen)).toEqual(['store_dashboard:u1']);
    expect(guardado.state.welcomeGuideId).toBeUndefined();
  });
  it('flujo: bienvenida → guía → pasos → fin', () => {
    const s = useOnboardingStore.getState();
    s.openWelcome('home');
    expect(useOnboardingStore.getState().welcomeGuideId).toBe('home');
    s.startGuide('home');
    expect(useOnboardingStore.getState()).toMatchObject({ welcomeGuideId: null, activeGuideId: 'home', stepIndex: 0 });
    s.goToStep(2);
    s.goToStep(-5);
    expect(useOnboardingStore.getState().stepIndex).toBe(0);
    s.stopGuide();
    expect(useOnboardingStore.getState().activeGuideId).toBeNull();
  });
  it('migra el estado antiguo: conserva solo que el visitante ya vio la portada', () => {
    const migrate = useOnboardingStore.persist.getOptions().migrate;
    expect(migrate({ completedGuides: ['client_home'], skippedGuides: [] }, 2).seen['home:guest']).toBeTruthy();
    expect(migrate({ completedGuides: [], skippedGuides: ['client_home'] }, 2).seen['home:guest']).toBeTruthy();
    expect(migrate({ completedGuides: ['store_dashboard'], skippedGuides: [] }, 2).seen).toEqual({});
  });
});
