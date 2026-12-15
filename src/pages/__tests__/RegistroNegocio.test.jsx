/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

// La casilla de Radix mide su tamaño: jsdom no trae ResizeObserver.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

const { signUp, toast, maybeSingle, estado } = vi.hoisted(() => ({
  signUp: vi.fn(),
  toast: vi.fn(),
  maybeSingle: vi.fn(),
  estado: { user: null },
}));
vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ signUp, user: estado.user }) }));
vi.mock('@/components/ui/use-toast', () => ({ toast: (...a) => toast(...a) }));
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }) },
}));

import StoreRegister from '../StoreRegister';

const Ruta = () => <p data-testid="ruta">{useLocation().pathname}</p>;
const montar = (inicial = '/registro?service=Farmacia') =>
  render(
    <MemoryRouter initialEntries={[inicial]}>
      <Routes>
        <Route path="/registro" element={<StoreRegister />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );

const llenar = (clave = 'Abcdef1!') => {
  fireEvent.change(screen.getByLabelText('Nombre del Negocio'), { target: { value: 'Droguería Central' } });
  fireEvent.change(screen.getByLabelText('Dirección del Negocio'), { target: { value: 'Calle 1 #2-3' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'dueno@correo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: clave } });
};
const aceptarYEnviar = () => {
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Registrar Negocio' }));
};

beforeEach(() => {
  vi.clearAllMocks();
  estado.user = null;
  maybeSingle.mockResolvedValue({ data: null });
  signUp.mockResolvedValue({ user: { identities: [{ id: '1' }] }, session: null, error: null });
});

describe('registro del negocio', () => {
  it('tiene un título principal, muestra el tipo elegido y no deja registrar sin aceptar los términos', () => {
    montar();
    expect(screen.getByRole('heading', { level: 1, name: 'Registrar Negocio' })).toBeTruthy();
    expect(screen.getByLabelText('Tipo de Negocio').value).toBe('Farmacia');
    expect(screen.getByRole('button', { name: 'Registrar Negocio' }).disabled).toBe(true);
    expect(screen.getByRole('link', { name: 'Ingresar' }).getAttribute('href')).toBe('/tienda/login');
  });

  it('sin ?service= el tipo es «General»', () => {
    montar('/registro');
    expect(screen.getByLabelText('Tipo de Negocio').value).toBe('General');
  });

  it('una contraseña insegura se rechaza antes de crear la cuenta', async () => {
    montar();
    llenar('abc');
    aceptarYEnviar();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Contraseña insegura' })));
    expect(signUp).not.toHaveBeenCalled();
  });

  it('crea la cuenta con el rol «tienda», la categoría de la base y la versión legal; sin sesión pide confirmar el correo', async () => {
    montar();
    llenar();
    aceptarYEnviar();
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const [correo, clave, opciones] = signUp.mock.calls[0];
    expect(correo).toBe('dueno@correo.com');
    expect(clave).toBe('Abcdef1!');
    expect(opciones.data).toMatchObject({
      role: 'tienda',
      accepted_terms: true,
      store_name: 'Droguería Central',
      address: 'Calle 1 #2-3',
      category: 'Farmacia',
      service_category: 'Farmacia / Droguería',
    });
    expect(opciones.data.legal_version).toBeTruthy();
    expect(opciones.emailRedirectTo).toMatch(/#\/auth\/confirm$/);
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/auth/confirm'));
  });

  it('con sesión inmediata (sin confirmación por correo) va directo al panel', async () => {
    signUp.mockResolvedValue({ user: { identities: [{ id: '1' }] }, session: { access_token: 'x' }, error: null });
    montar();
    llenar();
    aceptarYEnviar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/tienda/dashboard'));
  });

  it('un correo ya registrado se explica y no sigue adelante', async () => {
    signUp.mockResolvedValue({ user: null, session: null, error: { code: 'user_already_exists', message: 'User already registered' } });
    montar();
    llenar();
    aceptarYEnviar();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Error de Registro',
      description: expect.stringMatching(/ya está registrado/),
    })));
    expect(screen.queryByTestId('ruta')).toBeNull();
  });

  it('si el correo ya existe y Supabase responde un usuario sin identidades, también avisa', async () => {
    signUp.mockResolvedValue({ user: { identities: [] }, session: null, error: null });
    montar();
    llenar();
    aceptarYEnviar();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Correo ya registrado' })));
    expect(screen.queryByTestId('ruta')).toBeNull();
  });

  it('quien ya tiene un negocio no puede registrar otro: lo lleva a su panel', async () => {
    estado.user = { id: 'u-dueno' };
    maybeSingle.mockResolvedValue({ data: { category: 'Restaurante' } });
    montar();
    await waitFor(() => expect(screen.getByTestId('ruta').textContent).toBe('/tienda/dashboard'));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Acceso Redirigido' }));
  });
});
