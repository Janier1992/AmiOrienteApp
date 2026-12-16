import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { claveVisual, visualDeCategoria } from '../categoriasVisuales';
import { SERVICE_CATEGORIES_LIST } from '@/data/sample-data';
import PortadaIlustrada from '@/components/ilustraciones/PortadaIlustrada';
import BottomNavBar from '@/components/BottomNavBar';

vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ user: null }) }));

describe('aspecto visual de las categorías', () => {
  it('cada categoría del Home tiene su propia ilustración (ninguna repetida)', () => {
    const claves = SERVICE_CATEGORIES_LIST.map(claveVisual);
    expect(new Set(claves).size).toBe(SERVICE_CATEGORIES_LIST.length);
    SERVICE_CATEGORIES_LIST.forEach((c) => expect(visualDeCategoria(c).Ilustracion).toBeTypeOf('function'));
  });

  it.each([
    ['Farmacia / Droguería', 'farmacia'],
    ['Tienda de Ropa / Moda', 'ropa'],
    ['Papelería / Miscelánea', 'papeleria'],
    ['Panadería / Repostería', 'panaderia'],
    ['Supermercado / Abarrotes', 'supermercado'],
    ['Cultivadores', 'cultivador'],
    ['Veterinaria / Mascotas', 'veterinaria'],
    ['Otro Comercio', 'general'],
    ['Comercio General', 'general'],
    [undefined, 'general'],
    ['', 'general'],
  ])('el nombre de la base de datos «%s» se resuelve a «%s»', (nombre, clave) => {
    expect(claveVisual(nombre)).toBe(clave);
  });

  it.each([
    ['Hoteles', 'hotel'],
    ['Restaurantes', 'restaurante'],
    ['Sitios de Interés', 'sitio'],
    ['Naturaleza', 'naturaleza'],
    ['Actividades', 'naturaleza'],
  ])('la categoría de turismo «%s» usa la ilustración «%s»', (nombre, clave) => {
    expect(claveVisual(nombre)).toBe(clave);
  });
});

describe('portada ilustrada (sin foto)', () => {
  it('ocupa el lugar de una imagen: tiene nombre accesible y la ilustración es decorativa', () => {
    const { container } = render(<PortadaIlustrada categoria="Ropa" etiqueta="Boutique Central (sin foto)" />);
    expect(screen.getByRole('img', { name: 'Boutique Central (sin foto)' })).toBeTruthy();
    expect(container.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
  });

  it('sin etiqueta usa el nombre de la categoría', () => {
    render(<PortadaIlustrada categoria="Veterinaria" />);
    expect(screen.getByRole('img', { name: 'Sin foto · Veterinaria' })).toBeTruthy();
  });
});

describe('barra de navegación inferior', () => {
  const montar = (ruta) => render(<MemoryRouter initialEntries={[ruta]}><BottomNavBar /></MemoryRouter>);

  it('mantiene los 4 enlaces con su texto y marca el activo con aria-current', () => {
    montar('/servicios');
    ['Inicio', 'Productos', 'Servicios', 'Turismo'].forEach((t) => expect(screen.getByRole('link', { name: t })).toBeTruthy());
    expect(screen.getByRole('link', { name: 'Servicios' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Inicio' }).getAttribute('aria-current')).toBeNull();
  });

  it('los íconos son decorativos (el texto ya nombra cada sección)', () => {
    const { container } = montar('/');
    container.querySelectorAll('nav svg').forEach((s) => expect(s.getAttribute('aria-hidden')).toBe('true'));
  });
});

describe('foto real opcional por categoría', () => {
  it('la foto es una URL si existe el archivo en src/assets/categorias y null si no (entonces se usa la ilustración)', () => {
    SERVICE_CATEGORIES_LIST.forEach((c) => {
      const { foto } = visualDeCategoria(c);
      expect(foto === null || typeof foto === 'string').toBe(true);
    });
    expect(visualDeCategoria('Turismo sitio de interés').foto).toBeNull();
    expect(visualDeCategoria('Restaurante').foto).toMatch(/restaurante/);
  });
});
