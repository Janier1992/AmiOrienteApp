import { describe, it, expect } from 'vitest';
import { pedidosNuevos } from './use-new-delivery-alerts';

describe('pedidosNuevos', () => {
  it('devuelve solo los pedidos que no se conocían', () => {
    const r = pedidosNuevos(new Set(['a']), [{ id: 'a' }, { id: 'b' }]);
    expect(r.map((p) => p.id)).toEqual(['b']);
  });
  it('sin novedades devuelve lista vacía', () => {
    expect(pedidosNuevos(new Set(['a']), [{ id: 'a' }])).toEqual([]);
  });
});
