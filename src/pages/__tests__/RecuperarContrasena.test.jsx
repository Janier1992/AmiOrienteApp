/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('framer-motion', () => {
  const Div = ({ children, initial, animate, transition, ...p }) => <div {...p}>{children}</div>;
  return { motion: { div: Div }, AnimatePresence: ({ children }) => <>{children}</> };
});

const { supabaseAuth, toast, estado } = vi.hoisted(() => ({
  supabaseAuth: { resetPasswordForEmail: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(), verifyOtp: vi.fn() },
  toast: vi.fn(),
  // authState: sesión de la app; enlace: lo que dejó el enlace del correo al abrir la página.
  estado: { authState: { session: null, loading: false }, enlace: { tokenHash: null, tipo: null, error: null } },
}));
vi.mock('@/lib/customSupabaseClient', () => ({ supabase: { auth: supabaseAuth } }));
vi.mock('@/components/ui/use-toast', () => ({ toast: (...a) => toast(...a) }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => estado.authState }));
vi.mock('@/lib/authLinks', () => ({
  get ENLACE_INICIAL() { return estado.enlace; },
  MENSAJE_ENLACE_VENCIDO: 'El enlace venció o ya se usó.',
}));

import ForgotPasswordPage from '../ForgotPasswordPage';
import UpdatePasswordPage from '../UpdatePasswordPage';

const Ruta = () => <p data-testid="ruta">{useLocation().pathname}</p>;
const montar = (Pantalla) =>
  render(
    <MemoryRouter initialEntries={['/aqui']}>
      <Routes>
        <Route path="/aqui" element={<Pantalla />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  supabaseAuth.signOut.mockResolvedValue({ error: null });
  estado.authState = { session: null, loading: false };
  estado.enlace = { tokenHash: null, tipo: null, error: null };
});
afterEach(() => { vi.useRealTimers(); });

describe('recuperar contraseña (pedir el enlace)', () => {
  it('tiene un título principal y vuelve al ingreso', () => {
    montar(ForgotPasswordPage);
    expect(screen.getByRole('heading', { level: 1, name: /olvidaste tu contraseña/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /volver a inicio de sesión/i }).getAttribute('href')).toBe('/cliente/login');
  });

  it('envía el correo con un enlace que vuelve a la pantalla de actualizar (ruta con #)', async () => {
    supabaseAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
    montar(ForgotPasswordPage);
    fireEvent.change(screen.getByPlaceholderText('Tu correo electrónico'), { target: { value: 'ana@correo.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Enlace de Recuperación' }));
    await waitFor(() => expect(supabaseAuth.resetPasswordForEmail).toHaveBeenCalled());
    const [correo, opciones] = supabaseAuth.resetPasswordForEmail.mock.calls[0];
    expect(correo).toBe('ana@correo.com');
    expect(opciones.redirectTo).toMatch(/\/#\/actualizar-contrasena$/);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: '¡Correo enviado!' }));
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/cliente/login'));
  });

  it('si el servidor falla, avisa y se queda en la pantalla', async () => {
    supabaseAuth.resetPasswordForEmail.mockResolvedValue({ error: { message: 'Rate limit' } });
    montar(ForgotPasswordPage);
    fireEvent.change(screen.getByPlaceholderText('Tu correo electrónico'), { target: { value: 'ana@correo.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Enlace de Recuperación' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error al enviar correo', description: 'Rate limit' })));
    expect(screen.queryByTestId('ruta')).toBeNull();
  });
});

describe('actualizar contraseña (desde el enlace del correo)', () => {
  it('con la sesión de recuperación muestra el formulario con un título principal', () => {
    estado.authState = { session: { user: { id: 'u1' } }, loading: false };
    montar(UpdatePasswordPage);
    expect(screen.getByRole('heading', { level: 1, name: 'Crea tu Nueva Contraseña' })).toBeTruthy();
    expect(screen.getByPlaceholderText('Nueva Contraseña')).toBeTruthy();
  });

  it('una contraseña insegura se rechaza antes de llamar al servidor', async () => {
    estado.authState = { session: { user: { id: 'u1' } }, loading: false };
    montar(UpdatePasswordPage);
    fireEvent.change(screen.getByPlaceholderText('Nueva Contraseña'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar Contraseña' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Contraseña insegura' })));
    expect(supabaseAuth.updateUser).not.toHaveBeenCalled();
  });

  it('una contraseña válida se guarda, se cierra la sesión de recuperación y se va al ingreso', async () => {
    estado.authState = { session: { user: { id: 'u1' } }, loading: false };
    supabaseAuth.updateUser.mockResolvedValue({ error: null });
    montar(UpdatePasswordPage);
    fireEvent.change(screen.getByPlaceholderText('Nueva Contraseña'), { target: { value: 'Abcdef1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar Contraseña' }));
    await waitFor(() => expect(supabaseAuth.updateUser).toHaveBeenCalledWith({ password: 'Abcdef1!' }));
    await waitFor(() => expect(supabaseAuth.signOut).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/cliente/login'));
  });

  it('un enlace con token pide confirmar con un toque (los programas de correo no lo gastan) y luego muestra el formulario', async () => {
    estado.enlace = { tokenHash: 'abc', tipo: 'recovery', error: null };
    supabaseAuth.verifyOtp.mockResolvedValue({ error: null });
    montar(UpdatePasswordPage);
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(supabaseAuth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc', type: 'recovery' }));
    expect(await screen.findByPlaceholderText('Nueva Contraseña')).toBeTruthy();
  });

  it('un enlace vencido explica qué pasó y ofrece pedir uno nuevo', async () => {
    estado.enlace = { tokenHash: null, tipo: null, error: 'vencido' };
    montar(UpdatePasswordPage);
    expect(await screen.findByRole('heading', { name: 'Este enlace ya no sirve' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pedir un enlace nuevo' }));
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/recuperar-contrasena'));
  });

  it('sin sesión ni enlace válido, espera unos segundos y luego lo da por inválido (no antes)', async () => {
    vi.useFakeTimers();
    montar(UpdatePasswordPage);
    expect(screen.getByText('Verificando tu enlace…')).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.queryByText('Este enlace ya no sirve')).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(screen.getByText('Este enlace ya no sirve')).toBeTruthy();
  });
});
