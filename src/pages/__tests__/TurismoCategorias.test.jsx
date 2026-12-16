/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { categorias, lugares } = vi.hoisted(() => ({
  categorias: [
    { id: 'c1', name: 'Hoteles' }, { id: 'c2', name: 'Naturaleza' },
    { id: 'c3', name: 'Restaurantes' }, { id: 'c4', name: 'Sitios de Interés' },
  ],
  lugares: [
    { id: 's1', name: 'Capilla de Jesús Nazareno', address: 'Marinilla', image_urls: [], tourism_categories: { name: 'Sitios de Interés' } },
    { id: 's2', name: 'Piedra del Peñol', address: 'Vía Marinilla - El Peñol', image_urls: [], tourism_categories: { name: 'Naturaleza' } },
  ],
}));
vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: (tabla) => ({
      select: () => Promise.resolve({ data: tabla === 'tourism_categories' ? categorias : lugares, error: null }),
    }),
  },
}));

import TourismPage from '../TourismPage';

describe('Turismo: filtros por categoría', () => {
  it('solo muestra las categorías que tienen lugares (Hoteles y Restaurantes vacíos no aparecen)', async () => {
    render(<MemoryRouter><TourismPage /></MemoryRouter>);
    expect(await screen.findByText('Capilla de Jesús Nazareno')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Naturaleza/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sitios de Interés/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Hoteles/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Restaurantes/ })).toBeNull();
  });
});
