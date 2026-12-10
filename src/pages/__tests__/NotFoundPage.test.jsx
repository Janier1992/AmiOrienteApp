import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import NotFoundPage from '../NotFoundPage';

vi.mock('react-helmet', () => ({ Helmet: () => null }));

describe('página no encontrada', () => {
  it('una dirección que no existe muestra el aviso con salidas claras', () => {
    render(
      <MemoryRouter initialEntries={['/esto/no/existe']}>
        <Routes>
          <Route path="/" element={<p>inicio</p>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('No encontramos esa página')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Ver productos' }).getAttribute('href')).toBe('/productos');
  });
});
