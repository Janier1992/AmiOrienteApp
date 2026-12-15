import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom';
import { useOnboardingStore } from '@/stores/useOnboardingStore';
import { ONBOARDING_REPLAY_EVENT } from '@/lib/onboarding';
import { OnboardingController } from '../OnboardingController';

let authState = { user: null, loading: false };
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => authState }));
const updateUser = vi.fn();
vi.mock('@/lib/customSupabaseClient', () => ({ supabase: { auth: { updateUser: (...a) => updateUser(...a) } } }));


const PORTADA = (
  <div>
    <form data-tour="home-search" />
    <section data-tour="home-categories" />
    <section data-tour="home-nearby" />
    <button data-tour="cart-button" />
    <nav data-tour="main-nav" />
    <section data-tour="home-join" />
  </div>
);
const PANEL_CLIENTE = <main data-tour="customer-content"><aside data-tour="customer-nav" /></main>;

function app(ruta) {
  return (
    <MemoryRouter initialEntries={[ruta]}>
      <OnboardingController />
      <Routes>
        <Route path="/" element={PORTADA} />
        <Route path="/cliente/dashboard" element={PANEL_CLIENTE} />
        <Route path="/productos" element={<div>Productos</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const avanzar = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  useOnboardingStore.setState({ seen: {}, welcomeGuideId: null, activeGuideId: null, stepIndex: 0 });
  authState = { user: null, loading: false };
  updateUser.mockReset();
  updateUser.mockResolvedValue({ data: {}, error: null });
  // jsdom no calcula posiciones: todos los elementos «se ven» en la pantalla.
  Element.prototype.getBoundingClientRect = () => ({ top: 80, left: 40, width: 220, height: 44, right: 260, bottom: 124 });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { vi.useRealTimers(); delete Element.prototype.getBoundingClientRect; });

describe('Recorrido de bienvenida', () => {
  it('la bienvenida se cierra si la persona cambia de ruta (no tapa el ingreso ni el registro)', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <OnboardingController />
        <Link to="/productos">ir a productos</Link>
        <Routes>
          <Route path="/" element={PORTADA} />
          <Route path="/productos" element={<div>Productos</div>} />
        </Routes>
      </MemoryRouter>
    );
    await avanzar(1000);
    expect(screen.getByText('¡Bienvenido a AmiOriente!')).toBeTruthy();
    fireEvent.click(screen.getByText('ir a productos'));
    await avanzar(300);
    expect(screen.queryByText('¡Bienvenido a AmiOriente!')).toBeNull();
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
  });

  it('visitante sin cuenta: se ofrece en la portada y se anota como visto al aparecer', async () => {
    render(app('/'));
    await avanzar(1000);
    expect(screen.getByText('¡Bienvenido a AmiOriente!')).toBeTruthy();
    expect(useOnboardingStore.getState().seen['home:guest']).toBeTruthy();
  });

  it('una sola vez: tras cerrarla, ni recargar la portada ni volver a ella la muestran', async () => {
    const { unmount } = render(app('/'));
    await avanzar(1000);
    fireEvent.click(screen.getByText('Ahora no'));
    unmount();
    render(app('/'));
    await avanzar(8000);
    expect(screen.queryByText('¡Bienvenido a AmiOriente!')).toBeNull();
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
  });

  it('una sola vez aunque se abandone a la mitad (no hace falta terminarla)', async () => {
    const { unmount } = render(app('/'));
    await avanzar(1000);
    fireEvent.click(screen.getByText('Ver recorrido'));
    await avanzar(400);
    expect(screen.getByText('Busca lo que necesitas')).toBeTruthy();
    unmount(); // cierra la app a la mitad
    useOnboardingStore.setState({ activeGuideId: null });
    render(app('/'));
    await avanzar(8000);
    expect(screen.queryByText('¡Bienvenido a AmiOriente!')).toBeNull();
  });

  it('recorre los pasos de la portada y termina con «¡Listo!»', async () => {
    render(app('/'));
    await avanzar(1000);
    fireEvent.click(screen.getByText('Ver recorrido'));
    await avanzar(400);
    const titulos = ['Busca lo que necesitas', 'Explora por categorías', 'Negocios cerca de ti', 'Tu carrito', 'Muévete por la app', 'Haz parte de AmiOriente'];
    for (let i = 0; i < titulos.length; i += 1) {
      expect(screen.getByRole('dialog', { name: titulos[i] })).toBeTruthy();
      fireEvent.click(screen.getByText(i === titulos.length - 1 ? '¡Listo!' : 'Siguiente'));
      await avanzar(400);
    }
    expect(screen.queryByTestId('onboarding-tour')).toBeNull();
  });

  it('omite los pasos cuyo elemento no se ve en esa pantalla (p. ej. menú cerrado en el celular)', async () => {
    render(app('/'));
    document.querySelector('[data-tour="home-categories"]').style.display = 'none';
    await avanzar(1000);
    fireEvent.click(screen.getByText('Ver recorrido'));
    await avanzar(400);
    fireEvent.click(screen.getByText('Siguiente'));
    await avanzar(400);
    expect(screen.getByRole('dialog', { name: 'Negocios cerca de ti' })).toBeTruthy();
  });

  it('Escape cierra el recorrido', async () => {
    render(app('/'));
    await avanzar(1000);
    fireEvent.click(screen.getByText('Ver recorrido'));
    await avanzar(400);
    fireEvent.keyDown(window, { key: 'Escape' });
    await avanzar(300);
    expect(screen.queryByTestId('onboarding-tour')).toBeNull();
  });

  it('cuenta recién creada (cliente): ve su recorrido en su panel, no el de la portada', async () => {
    authState = { user: { id: 'u1', user_metadata: { role: 'cliente' } }, loading: false };
    render(app('/cliente/dashboard'));
    await avanzar(1000);
    expect(screen.getByText('¡Tu cuenta está lista!')).toBeTruthy();
    expect(useOnboardingStore.getState().seen['customer_dashboard:u1']).toBeTruthy();
  });

  it('con sesión iniciada, la portada no lanza el recorrido de visitantes', async () => {
    authState = { user: { id: 'u1', user_metadata: { role: 'cliente' } }, loading: false };
    render(app('/'));
    await avanzar(8000);
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
  });

  it('otra cuenta en el mismo dispositivo sí ve su recorrido', async () => {
    useOnboardingStore.setState({ seen: { 'customer_dashboard:u1': 'x' } });
    authState = { user: { id: 'u2', user_metadata: { role: 'cliente' } }, loading: false };
    render(app('/cliente/dashboard'));
    await avanzar(1000);
    expect(screen.getByText('¡Tu cuenta está lista!')).toBeTruthy();
  });

  it('no se lanza mientras se carga la sesión (evita mostrar la guía equivocada)', async () => {
    authState = { user: null, loading: true };
    render(app('/'));
    await avanzar(8000);
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
  });

  it('no se lanza en pantallas sin guía', async () => {
    render(app('/productos'));
    await avanzar(8000);
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
  });

  it('«Ver recorrido» la repite a pedido aunque ya se haya visto', async () => {
    useOnboardingStore.setState({ seen: { 'home:guest': 'x' } });
    render(app('/'));
    await avanzar(1000);
    expect(screen.queryByText('¡Bienvenido a AmiOriente!')).toBeNull();
    act(() => { window.dispatchEvent(new Event(ONBOARDING_REPLAY_EVENT)); });
    await avanzar(1000);
    expect(screen.getByText('¡Bienvenido a AmiOriente!')).toBeTruthy();
  });

  it('con cuenta, también se anota en la cuenta (sirve en otro celular)', async () => {
    authState = { user: { id: 'u1', user_metadata: { role: 'cliente' } }, loading: false };
    render(app('/cliente/dashboard'));
    await avanzar(1000);
    expect(updateUser).toHaveBeenCalledTimes(1);
    const { data } = updateUser.mock.calls[0][0];
    expect(Object.keys(data.onboarding_seen)).toEqual(['customer_dashboard']);
  });

  it('en otro dispositivo (sin registro local), si la cuenta ya la vio, no se repite', async () => {
    authState = { user: { id: 'u1', user_metadata: { role: 'cliente', onboarding_seen: { customer_dashboard: '2026-12-01' } } }, loading: false };
    render(app('/cliente/dashboard'));
    await avanzar(8000);
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('si no se puede guardar en la cuenta (sin red), el recorrido igual funciona y no se repite', async () => {
    updateUser.mockRejectedValue(new Error('sin red'));
    authState = { user: { id: 'u1', user_metadata: { role: 'cliente' } }, loading: false };
    render(app('/cliente/dashboard'));
    await avanzar(1000);
    expect(screen.getByText('¡Tu cuenta está lista!')).toBeTruthy();
    expect(useOnboardingStore.getState().seen['customer_dashboard:u1']).toBeTruthy();
  });

  it('el visitante sin cuenta no escribe nada en el servidor', async () => {
    render(app('/'));
    await avanzar(1000);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('si la pantalla no carga, no queda ninguna ventana abierta', async () => {
    render(<MemoryRouter initialEntries={['/']}><OnboardingController /><div>Sin portada</div></MemoryRouter>);
    await avanzar(10000);
    expect(useOnboardingStore.getState().welcomeGuideId).toBeNull();
    expect(useOnboardingStore.getState().seen['home:guest']).toBeUndefined();
  });
});
