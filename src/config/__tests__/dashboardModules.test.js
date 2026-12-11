import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CLAVES_OCULTABLES, COMMON_MODULE_LABELS, FEATURE_MODULE_LABELS } from '../dashboardModules';
import { STORE_TYPES } from '../storeTypes';

vi.mock('@/lib/customSupabaseClient', () => ({ supabase: {} }));

const raiz = path.resolve(__dirname, '../../..');
const leer = (ruta) => fs.readFileSync(path.join(raiz, ruta), 'utf8');

describe('catálogo de módulos ocultables', () => {
  it('toda pestaña común (menos Configuración) puede ocultarla el administrador', () => {
    const fuente = leer('src/pages/StoreDashboard/dashboards/UniversalStoreDashboard.jsx');
    const inicio = fuente.indexOf('const COMMON_TABS = [');
    const bloque = fuente.slice(inicio, fuente.indexOf('\n];', inicio));
    const rutas = [...bloque.matchAll(/path: '([a-z-]+)'/g)].map((m) => m[1]).filter((r) => r !== 'configuracion');
    expect(rutas.length).toBeGreaterThan(5);
    rutas.forEach((r) => expect(COMMON_MODULE_LABELS, `falta «${r}» en COMMON_MODULE_LABELS`).toHaveProperty(r));
  });

  it('todo módulo propio de un tipo de negocio tiene etiqueta en el portal', () => {
    const claves = new Set(Object.values(STORE_TYPES).flatMap((t) => t.features));
    claves.forEach((k) => expect(FEATURE_MODULE_LABELS, `falta «${k}»`).toHaveProperty(k));
  });

  it('configuracion, soporte y resumen nunca se pueden ocultar', () => {
    ['configuracion', 'soporte', 'overview', ''].forEach((k) => expect(CLAVES_OCULTABLES).not.toContain(k));
  });

  it('la lista permitida por la base de datos es la misma que la del portal', () => {
    const sql = leer('database_updates/20261028_admin_set_store_modules.sql');
    const inicio = sql.indexOf('v_permitidos constant text[] := ARRAY[');
    const bloque = sql.slice(inicio, sql.indexOf('];', inicio));
    const enSql = [...bloque.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect(enSql).toEqual([...CLAVES_OCULTABLES].sort());
  });
});
