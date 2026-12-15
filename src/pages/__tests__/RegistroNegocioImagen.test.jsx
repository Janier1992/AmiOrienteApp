/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.URL.createObjectURL = vi.fn(() => 'blob:vista');
globalThis.URL.revokeObjectURL = vi.fn();

const { signUp, toast, subir, actualizar } = vi.hoisted(() => ({
  signUp: vi.fn(), toast: vi.fn(), subir: vi.fn(), actualizar: vi.fn(),
}));
vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ signUp, user: null }) }));
vi.mock('@/components/ui/use-toast', () => ({ toast: (...a) => toast(...a) }));
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'tienda-1' } }) }) }),
      update: (d) => ({ eq: () => actualizar(d) }),
    }),
  },
}));
vi.mock('@/lib/imageUpload', async (orig) => ({ ...(await orig()), subirImagenPublica: (...a) => subir(...a) }));

import StoreRegister from '../StoreRegister';

const montar = () => render(
  <MemoryRouter initialEntries={['/registro?service=Restaurante']}>
    <Routes>
      <Route path="/registro" element={<StoreRegister />} />
      <Route path="*" element={<p>otra ruta</p>} />
    </Routes>
  </MemoryRouter>
);
const llenarYEnviar = () => {
  fireEvent.change(screen.getByLabelText('Nombre del Negocio'), { target: { value: 'Aja y Qué' } });
  fireEvent.change(screen.getByLabelText('Dirección del Negocio'), { target: { value: 'Calle 1 #2-3' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Abcdef1!' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Registrar Negocio' }));
};
const foto = () => new File(['x'], 'local.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  vi.clearAllMocks();
  actualizar.mockResolvedValue({ error: null });
  subir.mockResolvedValue('https://cdn/logos/local.jpg');
});

describe('registro del negocio: imagen opcional', () => {
  it('explica que es opcional y que sin ella se muestra una ilustración por defecto', () => {
    montar();
    expect(screen.getByLabelText('Imagen de tu negocio (opcional)')).toBeTruthy();
    expect(screen.getByText(/ilustración por defecto de tu categoría/i)).toBeTruthy();
  });

  it('sin imagen no sube nada', async () => {
    signUp.mockResolvedValue({ user: { id: 'u1', identities: [{ id: '1' }] }, session: { access_token: 't' }, error: null });
    montar();
    llenarYEnviar();
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(subir).not.toHaveBeenCalled();
  });

  it('con sesión sube la imagen a la carpeta del negocio y guarda logo_url', async () => {
    signUp.mockResolvedValue({ user: { id: 'u1', identities: [{ id: '1' }] }, session: { access_token: 't' }, error: null });
    montar();
    fireEvent.change(screen.getByLabelText('Imagen de tu negocio (opcional)'), { target: { files: [foto()] } });
    llenarYEnviar();
    await waitFor(() => expect(actualizar).toHaveBeenCalledWith({ logo_url: 'https://cdn/logos/local.jpg' }));
    expect(subir.mock.calls[0][2]).toMatch(/^tienda-1\/logos\//);
  });

  it('si la subida falla, el negocio se crea igual y se avisa que la agregue en Configuración', async () => {
    signUp.mockResolvedValue({ user: { id: 'u1', identities: [{ id: '1' }] }, session: { access_token: 't' }, error: null });
    subir.mockRejectedValue(new Error('sin permiso'));
    montar();
    fireEvent.change(screen.getByLabelText('Imagen de tu negocio (opcional)'), { target: { files: [foto()] } });
    llenarYEnviar();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Negocio creado sin imagen' })));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Registro Exitoso' }));
  });

  it('sin sesión (correo por confirmar) no intenta subir y recuerda agregarla en Configuración', async () => {
    signUp.mockResolvedValue({ user: { id: 'u1', identities: [{ id: '1' }] }, session: null, error: null });
    montar();
    fireEvent.change(screen.getByLabelText('Imagen de tu negocio (opcional)'), { target: { files: [foto()] } });
    llenarYEnviar();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: expect.stringMatching(/Configuración/) })));
    expect(subir).not.toHaveBeenCalled();
  });

  it('un archivo que no es imagen se rechaza', () => {
    montar();
    fireEvent.change(screen.getByLabelText('Imagen de tu negocio (opcional)'), { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Imagen no válida' }));
  });
});
