/* eslint-disable import/first */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';

const { visual } = vi.hoisted(() => ({ visual: { foto: null } }));
vi.mock('@/config/categoriasVisuales', () => ({
  visualDeCategoria: () => ({ foto: visual.foto, Ilustracion: (p) => <svg data-testid="ilustracion" {...p} />, portada: '', nombre: 'Restaurante' }),
}));

import ImagenDeCategoria from '../ImagenDeCategoria';
import PortadaIlustrada from '../PortadaIlustrada';

describe('ImagenDeCategoria', () => {
  it('sin foto muestra la ilustración', () => {
    visual.foto = null;
    const { queryByRole, getByTestId } = render(<ImagenDeCategoria categoria="Restaurante" />);
    expect(queryByRole('img')).toBeNull();
    expect(getByTestId('ilustracion')).toBeTruthy();
  });

  it('con foto la muestra (decorativa, carga diferida)', () => {
    visual.foto = '/categorias/restaurante.webp';
    const { container } = render(<ImagenDeCategoria categoria="Restaurante" />);
    const img = container.querySelector('img');
    expect(img.getAttribute('src')).toBe('/categorias/restaurante.webp');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('loading')).toBe('lazy');
  });

  it('si la foto falla al cargar, vuelve a la ilustración', () => {
    visual.foto = '/categorias/rota.webp';
    const { container, getByTestId } = render(<ImagenDeCategoria categoria="Restaurante" />);
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(getByTestId('ilustracion')).toBeTruthy();
  });

  it('la portada de un negocio/producto/lugar sin foto nunca usa la foto de la categoría: solo la ilustración', () => {
    visual.foto = '/categorias/restaurante.webp';
    const { container, getByTestId, getByRole } = render(<PortadaIlustrada categoria="Restaurante" etiqueta="Aja y Qué (sin foto)" />);
    expect(container.querySelector('img')).toBeNull();
    expect(getByTestId('ilustracion')).toBeTruthy();
    expect(getByRole('img', { name: 'Aja y Qué (sin foto)' })).toBeTruthy();
  });

  it('ImagenDeCategoria con sinFoto ignora la foto', () => {
    visual.foto = '/categorias/restaurante.webp';
    const { container, getByTestId } = render(<ImagenDeCategoria categoria="Restaurante" sinFoto />);
    expect(container.querySelector('img')).toBeNull();
    expect(getByTestId('ilustracion')).toBeTruthy();
  });
});
