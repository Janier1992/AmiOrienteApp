import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ILUSTRACIONES } from '../Ilustraciones';

describe('biblioteca de ilustraciones', () => {
  it('hay 10 categorías de negocio + 2 de turismo', () => {
    expect(Object.keys(ILUSTRACIONES)).toHaveLength(12);
  });

  it.each(Object.entries(ILUSTRACIONES))('«%s» es un SVG decorativo, cuadrado y sin descargas externas', (clave, Ilustracion) => {
    const { container } = render(<Ilustracion className="h-10 w-10" />);
    const svg = container.querySelector('svg');
    expect(svg.getAttribute('viewBox')).toBe('0 0 96 96');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toContain('h-10');
    expect(container.innerHTML).not.toMatch(/<image|href="http/);
  });
});
