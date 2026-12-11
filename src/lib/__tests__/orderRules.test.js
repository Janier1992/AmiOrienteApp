import { describe, it, expect } from 'vitest';
import { CUSTOMER_CANCELABLE_STATUSES, STORE_CANCELABLE_STATUSES, isActiveOrder, isNewOrder, nextStoreStatuses, orderChannel, nombreDelCliente } from '../orderRules';

describe('orderRules', () => {
  it('el cliente no puede cancelar cuando ya se prepara o va en camino', () => {
    ['En preparación', 'Listo para recogida', 'En curso', 'Entregado', 'Cancelado'].forEach((s) => {
      expect(CUSTOMER_CANCELABLE_STATUSES).not.toContain(s);
    });
    expect(CUSTOMER_CANCELABLE_STATUSES).toContain('Confirmado');
  });
  it('el negocio puede cancelar hasta que se recoge, no después', () => {
    expect(STORE_CANCELABLE_STATUSES).toContain('En preparación');
    expect(STORE_CANCELABLE_STATUSES).toContain('Listo para recogida');
    expect(STORE_CANCELABLE_STATUSES).not.toContain('En curso');
  });
  it('un pedido confirmado o en preparación sigue activo (antes se ocultaba al cliente)', () => {
    ['Confirmado', 'En preparación', 'Listo para recogida', 'En curso', 'Pendiente'].forEach((status) => {
      expect(isActiveOrder({ status })).toBe(true);
    });
    expect(isActiveOrder({ status: 'Entregado' })).toBe(false);
    expect(isActiveOrder({ status: 'Cancelado' })).toBe(false);
  });
  it('solo los pedidos sin atender cuentan como nuevos', () => {
    expect(isNewOrder({ status: 'Pendiente' })).toBe(true);
    expect(isNewOrder({ status: 'Confirmado' })).toBe(false);
  });
});

describe('orderChannel y nextStoreStatuses (espejo de la base de datos)', () => {
  it('deduce el tipo de pedido cuando la columna aún no existe', () => {
    expect(orderChannel({ channel: 'mostrador', customer_id: 'c1' })).toBe('mostrador');
    expect(orderChannel({ customer_id: null, delivery_address: 'x' })).toBe('mostrador');
    expect(orderChannel({ customer_id: 'u1', delivery_address: '{"reservation":{}}' })).toBe('mostrador');
    expect(orderChannel({ customer_id: 'c1', delivery_address: 'Calle 1 # 2-3' })).toBe('domicilio');
  });

  it('a domicilio el negocio llega solo hasta «Listo para recogida» y nunca retrocede', () => {
    const pedido = (status) => ({ status, customer_id: 'c1', delivery_address: 'Calle 1' });
    expect(nextStoreStatuses(pedido('Pendiente de pago en efectivo'))).toEqual(['Confirmado', 'En preparación', 'Listo para recogida']);
    expect(nextStoreStatuses(pedido('En preparación'))).toEqual(['Listo para recogida']);
    expect(nextStoreStatuses(pedido('Listo para recogida'))).toEqual([]);
    expect(nextStoreStatuses(pedido('En curso'))).toEqual([]);
    expect(nextStoreStatuses(pedido('Cancelado'))).toEqual([]);
  });

  it('en mostrador (punto de venta, mesas, hotel) el negocio puede cerrar la venta', () => {
    const venta = (status) => ({ status, channel: 'mostrador' });
    expect(nextStoreStatuses(venta('Confirmado'))).toEqual(['En preparación', 'Listo para recogida', 'En curso', 'Entregado']);
    expect(nextStoreStatuses(venta('En curso'))).toEqual(['Entregado']);
    expect(nextStoreStatuses(venta('Entregado'))).toEqual([]);
  });
});

describe('nombreDelCliente', () => {
  it('usa el nombre de la venta en mostrador cuando existe', () => {
    const o = { customer_id: null, delivery_address: JSON.stringify({ guest: { name: 'Doña Marta' } }) };
    expect(nombreDelCliente(o)).toBe('Doña Marta');
  });
  it('usa el nombre del perfil de un cliente registrado', () => {
    expect(nombreDelCliente({ customer_id: 'c1', delivery_address: 'Calle 1', profiles: { full_name: 'Ana Gómez' } })).toBe('Ana Gómez');
  });
  it('un pedido a domicilio sin nombre nunca se rotula «de mostrador»', () => {
    const r = nombreDelCliente({ customer_id: 'c1', delivery_address: 'Calle 1', profiles: { full_name: null } });
    expect(r).toBe('Cliente sin nombre');
    expect(r.toLowerCase()).not.toContain('mostrador');
  });
  it('una venta sin cliente ni nombre se muestra como venta en mostrador', () => {
    expect(nombreDelCliente({ customer_id: null, delivery_address: '{}' })).toBe('Venta en mostrador');
  });
});
