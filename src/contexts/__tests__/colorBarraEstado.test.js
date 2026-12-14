import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { aplicarColorBarraEstado, COLOR_BARRA_ESTADO } from '../ThemeContext';

describe('color de la barra de estado', () => {
  it('cambia el theme-color según el tema', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#16a34a" />';
    aplicarColorBarraEstado('dark');
    expect(document.querySelector('meta[name="theme-color"]').content).toBe(COLOR_BARRA_ESTADO.dark);
    aplicarColorBarraEstado('light');
    expect(document.querySelector('meta[name="theme-color"]').content).toBe(COLOR_BARRA_ESTADO.light);
  });

  it('no falla si no existe la etiqueta', () => {
    document.head.innerHTML = '';
    expect(() => aplicarColorBarraEstado('dark')).not.toThrow();
  });
});

describe('áreas seguras del iPhone', () => {
  const leer = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');
  it('mantiene viewport-fit=cover', () => {
    expect(leer('../../../index.html')).toContain('viewport-fit=cover');
  });
  it('la cabecera y la barra inferior respetan los márgenes seguros', () => {
    expect(leer('../../components/SiteHeader.jsx')).toContain('safe-area-inset-top');
    expect(leer('../../components/BottomNavBar.jsx')).toContain('safe-area-inset-bottom');
    expect(leer('../../App.jsx')).toContain('safe-area-inset-bottom');
  });
});
