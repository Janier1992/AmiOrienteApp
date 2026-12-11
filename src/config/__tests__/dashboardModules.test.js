import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CLAVES_OCULTABLES, COMMON_MODULE_LABELS, FEATURE_MODULE_LABELS, SECCIONES_FIJAS,
  etiquetaDeModulo, modulosDisponibles, modulosHabilitados, nichoDeTienda,
} from '../dashboardModules';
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
    const sql = leer('database_updates/20261029_store_enabled_modules.sql');
    const inicio = sql.indexOf('v_permitidos constant text[] := ARRAY[');
    const bloque = sql.slice(inicio, sql.indexOf('];', inicio));
    const enSql = [...bloque.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect(enSql).toEqual([...CLAVES_OCULTABLES].sort());
  });
});

describe('menú del negocio y portal comparten la misma lista', () => {
  const nichos = Object.entries(STORE_TYPES);

  it.each(nichos)('%s: sin configurar, el negocio ve el estándar completo de su nicho', (_, nicho) => {
    const tienda = { disabled_modules: [], enabled_modules: null };
    expect(modulosHabilitados(tienda, nicho)).toEqual(modulosDisponibles(nicho));
  });

  it.each(nichos)('%s: toda clave disponible tiene etiqueta (la misma en menú y portal)', (_, nicho) => {
    modulosDisponibles(nicho).forEach((k) => expect(etiquetaDeModulo(k, nicho.terminology)).not.toBe(k));
  });

  it('con lista habilitada solo se ve lo marcado y lo ajeno al nicho se ignora', () => {
    const restaurante = STORE_TYPES.restaurante;
    const tienda = { enabled_modules: ['pos', 'orders', 'finanzas', 'rooms', 'inventado'] };
    expect(modulosHabilitados(tienda, restaurante)).toEqual(['orders', 'pos', 'finanzas']);
  });

  it('una lista vacía deja el menú sin módulos opcionales', () => {
    expect(modulosHabilitados({ enabled_modules: [] }, STORE_TYPES.farmacia)).toEqual([]);
  });

  it('un módulo nuevo (no marcado) no aparece mientras haya lista habilitada', () => {
    const farmacia = STORE_TYPES.farmacia;
    const sinInventario = modulosDisponibles(farmacia).filter((k) => k !== 'inventory');
    expect(modulosHabilitados({ enabled_modules: sinInventario }, farmacia)).not.toContain('inventory');
  });

  it('negocios anteriores: el estándar menos lo que ya estaba oculto', () => {
    const tienda = { enabled_modules: null, disabled_modules: ['tables', 'menu', 'finanzas'] };
    const r = modulosHabilitados(tienda, STORE_TYPES.restaurante);
    expect(r).not.toContain('tables');
    expect(r).not.toContain('finanzas');
    expect(r).toContain('orders');
  });

  it('usa los nombres del nicho en el portal igual que en el menú', () => {
    expect(etiquetaDeModulo('orders', STORE_TYPES.restaurante.terminology)).toBe('Comandas');
    expect(etiquetaDeModulo('products', STORE_TYPES.restaurante.terminology)).toBe('Platos');
  });

  it('el nicho se resuelve igual por nombre de categoría o por categoría de respaldo', () => {
    expect(nichoDeTienda({ service_categories: { name: 'Farmacia / Droguería' } })).toBe(STORE_TYPES.farmacia);
    expect(nichoDeTienda({ category: 'Restaurante' })).toBe(STORE_TYPES.restaurante);
  });

  it('las secciones fijas no se administran', () => {
    SECCIONES_FIJAS.forEach(({ key }) => expect(CLAVES_OCULTABLES).not.toContain(key));
  });
});
