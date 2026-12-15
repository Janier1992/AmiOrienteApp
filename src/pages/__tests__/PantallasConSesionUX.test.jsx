import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Revisión UX de pantallas con sesión: comprobaciones sobre el código fuente de piezas
// que son demasiado pesadas de montar (panel del domiciliario, administración, resumen).
const leer = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');

describe('Pantallas con sesión · accesibilidad y legibilidad', () => {
  it('las pestañas del domiciliario muestran su texto también en el celular', () => {
    const f = leer('../DeliveryDashboard.jsx');
    expect(f).not.toContain('hidden sm:inline">Disponibles');
    ['Disponibles', 'En curso', 'Historial', 'Ganancias'].forEach((t) => expect(f).toContain(t));
  });

  it('la administración tiene tarjetas de negocio para el celular y botones de 44 px', () => {
    const f = leer('../AdminDashboard.jsx');
    expect(f).toContain('md:hidden');
    expect(f).toContain('accionesDeNegocio');
    expect(f).toContain('min-h-[44px]');
  });

  it('el resumen muestra la comisión como dato normal con su porcentaje (sin signo menos rojo)', () => {
    const f = leer('../StoreDashboard/OverviewTab.jsx');
    expect(f).toContain('PLATFORM_COMMISSION_PERCENT');
    expect(f).not.toContain('text-red-500');
  });

  it('cifras y fechas con formato fijo de Colombia (no dependen del idioma del celular)', () => {
    const f = leer('../StoreDashboard/OrdersManagementTab.jsx');
    expect(f).not.toMatch(/toLocale(Date)?String\(\)/);
  });

  it('los botones de acción de los pedidos del negocio miden 44 px en las tarjetas', () => {
    const f = leer('../StoreDashboard/OrdersManagementTab.jsx');
    expect(f).toContain('h-11 flex-1');
  });
});
