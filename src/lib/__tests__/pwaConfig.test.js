import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(__dirname, '../../..');
const leer = (...partes) => readFileSync(path.join(raiz, ...partes), 'utf8');

// Guardias contra regresiones de la configuración de la app instalable (PWA).
describe('configuración de la PWA', () => {
  const vite = leer('vite.config.js');

  it('no guarda respuestas de la API de datos en la caché del navegador (privacidad en teléfonos compartidos)', () => {
    expect(vite).not.toMatch(/rest\/v1/);
    expect(vite).not.toMatch(/supabase-api-cache/);
  });

  it('no depende de servidores de terceros para el ícono ni las capturas', () => {
    expect(vite).not.toMatch(/horizons-cdn/);
    expect(leer('index.html')).not.toMatch(/horizons-cdn/);
  });

  it('hay un solo service worker (el que genera vite-plugin-pwa), sin copia a mano en public/', () => {
    expect(existsSync(path.join(raiz, 'public', 'sw.js'))).toBe(false);
  });
});
