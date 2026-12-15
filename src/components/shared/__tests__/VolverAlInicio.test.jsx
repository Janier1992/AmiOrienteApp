import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VolverAlInicio from '../VolverAlInicio';
import { Card, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';

describe('Accesibilidad de ingreso y registro', () => {
  it('«Volver al inicio» lleva a la portada, con fondo propio y alto táctil de 44 px', () => {
    render(<MemoryRouter><VolverAlInicio /></MemoryRouter>);
    const enlace = screen.getByRole('link', { name: /volver al inicio/i });
    expect(enlace.getAttribute('href')).toBe('/');
    expect(enlace.className).toContain('min-h-[44px]');
    expect(enlace.className).toContain('bg-background/90');
  });

  it('CardTitle usa h3 por defecto y acepta otro nivel (h1 en el ingreso)', () => {
    render(<Card><CardTitle>Uno</CardTitle><CardTitle as="h1">Dos</CardTitle></Card>);
    expect(screen.getByRole('heading', { level: 3, name: 'Uno' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Dos' })).toBeTruthy();
  });

  it('la casilla conserva su caja de 16 px pero amplía la zona táctil a unos 44 px', () => {
    render(<Checkbox aria-label="acepto" />);
    const casilla = screen.getByRole('checkbox', { name: 'acepto' });
    expect(casilla.className).toContain('h-4');
    expect(casilla.className).toContain('after:-inset-3.5');
  });
});
