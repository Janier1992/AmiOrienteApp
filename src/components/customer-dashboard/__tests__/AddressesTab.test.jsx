/* eslint-disable import/first -- los mocks de vitest van antes de importar el componente */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const llamadas = { insert: vi.fn(), update: vi.fn() };
let filas = [];
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: filas, error: null }) }) }),
      insert: (v) => { llamadas.insert(v); return Promise.resolve({ error: null }); },
      update: (v) => { llamadas.update(v); return { eq: () => Promise.resolve({ error: null }) }; },
      delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }),
  },
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));
let elegirPunto;
vi.mock('@/components/maps/SelectorDeUbicacion', () => ({
  default: ({ onChange }) => { elegirPunto = onChange; return <div data-testid="selector" />; },
}));

import AddressesTab from '../AddressesTab';
import { toast } from '@/components/ui/use-toast';

beforeEach(() => { vi.clearAllMocks(); filas = []; });

describe('Mis Direcciones', () => {
  it('guarda la dirección con el punto real y el municipio de ese punto (ya no «Rionegro» fijo)', async () => {
    render(<AddressesTab userId="u1" />);
    fireEvent.click(await screen.findByRole('button', { name: /nueva dirección/i }));
    fireEvent.change(screen.getByPlaceholderText(/apartamento centro/i), { target: { value: 'Casa' } });
    elegirPunto({ lat: 6.1555, lng: -75.3733, direccion: 'Carrera 30 28-45', ciudad: 'Marinilla, Antioquia' });
    await waitFor(() => expect(screen.getByDisplayValue('Carrera 30 28-45')).toBeTruthy());
    expect(screen.getByDisplayValue('Marinilla, Antioquia')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /guardar dirección/i }));
    await waitFor(() => expect(llamadas.insert).toHaveBeenCalled());
    expect(llamadas.insert.mock.calls[0][0][0]).toMatchObject({
      name: 'Casa', address_line: 'Carrera 30 28-45', city: 'Marinilla, Antioquia', lat: 6.1555, lng: -75.3733, user_id: 'u1',
    });
  });

  it('el municipio se puede cambiar a mano y la dirección escrita no se pisa', async () => {
    render(<AddressesTab userId="u1" />);
    fireEvent.click(await screen.findByRole('button', { name: /nueva dirección/i }));
    fireEvent.change(screen.getByPlaceholderText(/apartamento centro/i), { target: { value: 'Finca' } });
    fireEvent.change(screen.getByPlaceholderText(/calle 123/i), { target: { value: 'Vereda Las Mercedes' } });
    elegirPunto({ lat: 6.2, lng: -75.4, direccion: 'Otra calle', ciudad: 'Rionegro, Antioquia' });
    await waitFor(() => expect(screen.getByDisplayValue('Rionegro, Antioquia')).toBeTruthy());
    expect(screen.getByDisplayValue('Vereda Las Mercedes')).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('Rionegro, Antioquia'), { target: { value: 'Guarne, Antioquia' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar dirección/i }));
    await waitFor(() => expect(llamadas.insert).toHaveBeenCalled());
    expect(llamadas.insert.mock.calls[0][0][0]).toMatchObject({ address_line: 'Vereda Las Mercedes', city: 'Guarne, Antioquia' });
  });

  it('no deja guardar sin marcar el punto en el mapa', async () => {
    render(<AddressesTab userId="u1" />);
    fireEvent.click(await screen.findByRole('button', { name: /nueva dirección/i }));
    fireEvent.change(screen.getByPlaceholderText(/apartamento centro/i), { target: { value: 'Casa' } });
    fireEvent.change(screen.getByPlaceholderText(/calle 123/i), { target: { value: 'Calle 1 # 2-3' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar dirección/i }));
    expect(llamadas.insert).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Falta marcar el punto' }));
  });

  it('las direcciones antiguas sin punto avisan y se pueden ubicar', async () => {
    filas = [{ id: 'a1', name: 'Casa - Finca', address_line: 'Veredera las Mercedes', city: 'Rionegro', is_default: false, lat: null, lng: null }];
    render(<AddressesTab userId="u1" />);
    expect(await screen.findByText(/Sin punto en el mapa/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /ubicar en el mapa/i }));
    expect(await screen.findByText(/Ubicar \/ editar dirección/)).toBeTruthy();
  });
});
