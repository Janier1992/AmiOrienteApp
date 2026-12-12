/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const actualizar = vi.hoisted(() => vi.fn());
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: { from: () => ({ update: (v) => { actualizar(v); return { eq: () => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 's1', ...v }, error: null }) }) }) }; } }) },
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/imageUpload', () => ({ subirImagenPublica: vi.fn(), rutaDeImagen: vi.fn() }));
let elegirPunto;
vi.mock('@/components/maps/SelectorDeUbicacion', () => ({ default: ({ onChange }) => { elegirPunto = onChange; return <div data-testid="selector" />; } }));

import StoreConfigTab from '../StoreConfigTab';

beforeEach(() => vi.clearAllMocks());

describe('Configuración del negocio · ubicación', () => {
  it('avisa cuando el negocio aún no tiene punto y guarda la latitud y longitud elegidas', async () => {
    const setStore = vi.fn();
    render(<StoreConfigTab store={{ id: 's1', name: 'La Brasa', address: 'Calle 5 #4-20' }} setStore={setStore} user={{ id: 'u1' }} />);
    expect(screen.getByRole('status').textContent).toMatch(/Aún no marcaste dónde queda tu negocio/);
    elegirPunto({ lat: 6.1503, lng: -75.3737, direccion: 'Otra dirección', ciudad: 'Marinilla' });
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /guardar/i }));
    await waitFor(() => expect(actualizar).toHaveBeenCalled());
    expect(actualizar.mock.calls[0][0]).toMatchObject({ latitude: 6.1503, longitude: -75.3737, address: 'Calle 5 #4-20' });
  });
});
