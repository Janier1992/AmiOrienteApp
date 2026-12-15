/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('framer-motion', () => {
  const Div = ({ children, initial, animate, transition, ...p }) => <div {...p}>{children}</div>;
  return { motion: { div: Div }, AnimatePresence: ({ children }) => <>{children}</> };
});

const signIn = vi.fn();
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ signIn }) }));

import CustomerLogin from '../CustomerLogin';
import StoreLogin from '../StoreLogin';
import DeliveryLogin from '../DeliveryLogin';

const Ruta = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="ruta">{pathname + search}</p>;
};

const montar = (Pantalla, ruta, inicial = '/login') =>
  render(
    <MemoryRouter initialEntries={[inicial]}>
      <Routes>
        <Route path="/login" element={<Pantalla />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );

const llenarYEnviar = (correo = 'ana@correo.com', clave = 'Clave123!') => {
  fireEvent.change(screen.getByPlaceholderText('Correo Electrónico'), { target: { value: correo } });
  fireEvent.change(screen.getByPlaceholderText('Contraseña'), { target: { value: clave } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar Sesión' }));
};

const CASOS = [
  { nombre: 'cliente', Pantalla: CustomerLogin, titulo: 'Bienvenido de Nuevo', registro: '/cliente/registro', rol: 'cliente', inicio: '/cliente/dashboard' },
  { nombre: 'negocio', Pantalla: StoreLogin, titulo: 'Acceso para Negocios', registro: '/servicios/registro', rol: 'tienda', inicio: '/tienda/dashboard' },
  { nombre: 'domiciliario', Pantalla: DeliveryLogin, titulo: 'Acceso Domiciliario', registro: '/domiciliario/registro', rol: 'domiciliario', inicio: '/domiciliario/dashboard' },
];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe.each(CASOS)('ingreso del $nombre', ({ Pantalla, titulo, registro, rol, inicio }) => {
  it('muestra un único título principal, el formulario y los enlaces de ayuda', () => {
    montar(Pantalla);
    expect(screen.getByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByPlaceholderText('Correo Electrónico').getAttribute('type')).toBe('email');
    expect(screen.getByPlaceholderText('Contraseña').getAttribute('type')).toBe('password');
    expect(screen.getByRole('link', { name: /olvidaste tu contraseña/i }).getAttribute('href')).toBe('/recuperar-contrasena');
    expect(screen.getByRole('link', { name: /regístrate aquí/i }).getAttribute('href')).toContain(registro);
    expect(screen.getByRole('link', { name: /volver al inicio/i }).getAttribute('href')).toBe('/');
  });

  it('con credenciales correctas entra a su panel', async () => {
    signIn.mockResolvedValue({ user: { user_metadata: { role: rol } }, error: null, isAdmin: false });
    montar(Pantalla);
    llenarYEnviar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe(inicio));
    expect(signIn).toHaveBeenCalledWith('ana@correo.com', 'Clave123!');
  });

  it('una cuenta de administración va al panel de administración', async () => {
    signIn.mockResolvedValue({ user: { user_metadata: { role: rol } }, error: null, isAdmin: true });
    montar(Pantalla);
    llenarYEnviar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/admin'));
  });

  it('con credenciales incorrectas no cambia de pantalla y se puede reintentar', async () => {
    signIn.mockResolvedValue({ user: null, error: { message: 'Invalid login credentials' }, isAdmin: false });
    montar(Pantalla);
    llenarYEnviar('ana@correo.com', 'mala');
    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('ruta')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar Sesión' }).disabled).toBe(false));
  });

  it('mientras ingresa, el botón avisa y no se puede pulsar otra vez', async () => {
    let terminar;
    signIn.mockReturnValue(new Promise((r) => { terminar = r; }));
    montar(Pantalla);
    llenarYEnviar();
    const boton = await screen.findByRole('button', { name: 'Ingresando...' });
    expect(boton.disabled).toBe(true);
    terminar({ user: null, error: { message: 'x' }, isAdmin: false });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar Sesión' })).toBeTruthy());
  });

  it('respeta ?redirect= hacia una ruta interna, pero ignora destinos externos', async () => {
    signIn.mockResolvedValue({ user: { user_metadata: { role: rol } }, error: null, isAdmin: false });
    const { unmount } = montar(Pantalla, null, '/login?redirect=/checkout');
    llenarYEnviar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/checkout'));
    unmount();

    montar(Pantalla, null, '/login?redirect=//sitio-malo.com');
    llenarYEnviar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe(inicio));
  });
});
