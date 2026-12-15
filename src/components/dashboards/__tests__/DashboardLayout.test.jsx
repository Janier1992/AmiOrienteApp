import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Home, Package } from 'lucide-react';

vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('@/hooks/use-forced-light-theme', () => ({ useForcedLightTheme: () => {} }));
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ signOut: vi.fn() }) }));

const navItems = [
  { label: 'Resumen', icon: Home, path: '' },
  { label: 'Pedidos', icon: Package, path: 'pedidos' },
];

const montar = async (ruta) => {
  const { DashboardLayout } = await import('../DashboardLayout');
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <DashboardLayout title="Restaurante La Brasa" navItems={navItems}><p>contenido</p></DashboardLayout>
    </MemoryRouter>
  );
};

describe('DashboardLayout · encabezado de sección', () => {
  it('dice en qué negocio y sección estás (un solo título principal)', async () => {
    await montar('/tienda/dashboard/pedidos');
    expect(screen.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeTruthy();
    expect(screen.getAllByText('Restaurante La Brasa').length).toBeGreaterThan(0);
  });

  it('en la raíz del panel la sección es «Resumen»', async () => {
    await montar('/tienda/dashboard');
    expect(screen.getByRole('heading', { level: 1, name: 'Resumen' })).toBeTruthy();
  });

  it('el botón del menú tiene nombre accesible y 44 px', async () => {
    await montar('/tienda/dashboard');
    const boton = screen.getByRole('button', { name: 'Abrir el menú' });
    expect(boton.className).toContain('h-11');
  });
});
