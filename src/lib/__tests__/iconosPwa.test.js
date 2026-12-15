import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Los iconos de la app instalada deben ser PNG reales, cuadrados y del tamaño que declara el manifiesto
// (antes era una foto JPEG de 211×191 px declarada como PNG de 512, que se veía borrosa y recortada).
const raiz = process.cwd(); // las pruebas se ejecutan desde la raíz del repositorio
const leer = (r) => readFileSync(join(raiz, r));

const dimensiones = (buf) => {
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a'); // firma PNG (no JPEG)
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
};

describe('iconos de la app instalada', () => {
  const esperados = { 'icon-192.png': 192, 'icon-512.png': 512, 'icon-maskable-512.png': 512, 'apple-touch-icon.png': 180, 'favicon-48.png': 48 };

  Object.entries(esperados).forEach(([archivo, lado]) => {
    it(`${archivo} es un PNG cuadrado de ${lado} px`, () => {
      expect(dimensiones(leer(`public/icons/${archivo}`))).toEqual({ w: lado, h: lado });
    });
  });

  it('el logo de la cabecera es un PNG real, cuadrado y con transparencia, y existe su versión SVG', () => {
    const png = leer('public/logo.png');
    expect(dimensiones(png).w).toBe(dimensiones(png).h);
    expect(png[25]).toBe(6); // tipo de color 6 = RGBA (fondo transparente: se ve bien en tema claro y oscuro)
    const svg = leer('public/logo.svg').toString();
    expect(svg).toContain('<svg');
    expect(svg).toContain('AmiOriente');
  });

  it('el manifiesto declara los iconos reales, con uno «maskable» aparte', () => {
    const cfg = leer('vite.config.js').toString();
    ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png'].forEach((r) => expect(cfg).toContain(r));
    expect(cfg).not.toContain("purpose: 'any maskable'");
    expect(cfg).not.toMatch(/src: '\/logo\.png'/);
  });

  it('el index.html apunta a iconos que existen', () => {
    const html = leer('index.html').toString();
    const rutas = [...html.matchAll(/(?:rel="(?:icon|apple-touch-icon)"[^>]*href)="(\/icons\/[^"]+)"/g)].map((m) => m[1]);
    expect(rutas.length).toBeGreaterThanOrEqual(2);
    rutas.forEach((r) => expect(existsSync(join(raiz, `public${r}`)), r).toBe(true));
  });
});
