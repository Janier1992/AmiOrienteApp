import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorBoundary from '../ErrorBoundary';

vi.mock('@/lib/errorReporter', () => ({ reportarError: vi.fn() }));
const recargarUnaVez = vi.fn();
vi.mock('@/lib/recargaPorVersion', async (orig) => ({ ...(await orig()), recargarUnaVez: (...a) => recargarUnaVez(...a) }));

let fallar = true;
const Bomba = ({ mensaje }) => {
  if (fallar) throw new Error(mensaje);
  return <p>pantalla sana</p>;
};

beforeEach(() => {
  fallar = true;
  recargarUnaVez.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('ErrorBoundary', () => {
  it('«Reintentar» vuelve a dibujar la pantalla sin recargar la app', () => {
    render(<ErrorBoundary><Bomba mensaje="falla de lógica" /></ErrorBoundary>);
    expect(screen.getByText('Algo salió mal')).toBeTruthy();
    expect(recargarUnaVez).not.toHaveBeenCalled();
    fallar = false;
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(screen.getByText('pantalla sana')).toBeTruthy();
  });

  it('un error de carga de archivos (versión vieja) pide la recarga automática', () => {
    render(<ErrorBoundary><Bomba mensaje="Failed to fetch dynamically imported module: x" /></ErrorBoundary>);
    expect(recargarUnaVez).toHaveBeenCalledTimes(1);
  });

  it('ofrece también recargar e ir al inicio', () => {
    render(<ErrorBoundary><Bomba mensaje="x" /></ErrorBoundary>);
    expect(screen.getByRole('button', { name: /recargar/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /ir al inicio/i })).toBeTruthy();
  });
});
