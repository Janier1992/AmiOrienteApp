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

  it('la portada con foto conserva su nombre accesible y agrega un degradado para legibilidad', () => {
    visual.foto = '/categorias/restaurante.webp';
    const { getByRole, container } = render(<PortadaIlustrada categoria="Restaurante" etiqueta="Aja y Qué (sin foto)" />);
    expect(getByRole('img', { name: 'Aja y Qué (sin foto)' })).toBeTruthy();
    expect(container.querySelector('.bg-gradient-to-t')).toBeTruthy();
  });

  it('la marca «Imagen de referencia» solo aparece si se pide y hay foto de categoría', () => {
    visual.foto = '/categorias/restaurante.webp';
    const con = render(<PortadaIlustrada categoria="Restaurante" marcaReferencia />);
    expect(con.getByText('Imagen de referencia')).toBeTruthy();
    con.unmount();
    const sin = render(<PortadaIlustrada categoria="Restaurante" />);
    expect(sin.queryByText('Imagen de referencia')).toBeNull();
    sin.unmount();
    visual.foto = null;
    const sinFoto = render(<PortadaIlustrada categoria="Restaurante" marcaReferencia />);
    expect(sinFoto.queryByText('Imagen de referencia')).toBeNull();
  });
});
