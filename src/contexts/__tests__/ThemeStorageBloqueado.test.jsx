import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../ThemeContext';

afterEach(() => vi.restoreAllMocks());

const Tema = () => <p>tema: {useTheme().theme}</p>;

describe('ThemeProvider con el almacenamiento bloqueado', () => {
  it('arranca igual (antes dejaba la app en blanco en algunos iPhone)', () => {
    const bloqueo = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(bloqueo);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(bloqueo);
    render(<ThemeProvider><Tema /></ThemeProvider>);
    expect(screen.getByText('tema: light')).toBeTruthy();
  });
});
