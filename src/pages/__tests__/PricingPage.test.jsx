import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PricingPage from '../PricingPage';

vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => ({ order: () => Promise.resolve({
      data: [{ id: 'basic', name: 'Comisión por venta', description: 'd', price_cop: 0, commission_percent: 12, max_team_members: 10, features: ['Uno'], sort_order: 1 }],
      error: null }) }) }),
  },
}));

describe('PricingPage · todo por comisión', () => {
  it('muestra un solo modelo con el 12 % y un ejemplo con números', async () => {
    render(<MemoryRouter><PricingPage /></MemoryRouter>);
    expect(await screen.findByText('Todo es por comisión')).toBeTruthy();
    expect(screen.getByText('12 %')).toBeTruthy();
    expect(screen.getByLabelText('Ejemplo').textContent.replace(/\s/g, '')).toContain('$12.000');
    expect(screen.getByLabelText('Ejemplo').textContent.replace(/\s/g, '')).toContain('$88.000');
    expect(screen.queryByText(/Profesional/)).toBeNull();
    expect(screen.queryByText(/mes/)).toBeNull();
  });
  it('lleva al registro del negocio', async () => {
    render(<MemoryRouter><PricingPage /></MemoryRouter>);
    expect((await screen.findByRole('link', { name: /registrar mi negocio/i })).getAttribute('href')).toBe('/tienda/registro');
  });
});
