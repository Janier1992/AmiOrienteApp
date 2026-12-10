import { describe, it, expect } from 'vitest';
import {
  validarDireccion, dentroDeColombia, redondearCoordenada, claveDePedido, totalEsperado, diferenciaDeTotal,
} from '../checkout';
import { SERVICE_FEE, DELIVERY_BASE_FEE } from '../constants';

describe('validarDireccion', () => {
  it('pide la dirección cuando está vacía o solo tiene espacios', () => {
    expect(validarDireccion('')).toMatch(/ingresa una dirección/);
    expect(validarDireccion('    ')).toMatch(/ingresa una dirección/);
    expect(validarDireccion(null)).toMatch(/ingresa una dirección/);
  });
  it('rechaza direcciones demasiado cortas o largas y acepta una normal', () => {
    expect(validarDireccion('casa')).toMatch(/completa/);
    expect(validarDireccion('x'.repeat(301))).toMatch(/muy larga/);
    expect(validarDireccion('Calle 5 #4-20, Barrio Centro')).toBeNull();
    expect(validarDireccion('  Cra 30 # 28-10  ')).toBeNull();
  });
});

describe('ubicación', () => {
  it('acepta puntos de Colombia (Marinilla) y rechaza los de fuera o inválidos', () => {
    expect(dentroDeColombia(6.17, -75.34)).toBe(true);
    expect(dentroDeColombia(40.4, -3.7)).toBe(false);
    expect(dentroDeColombia(0, 0)).toBe(false);
    expect(dentroDeColombia(NaN, -75)).toBe(false);
    expect(dentroDeColombia(null, null)).toBe(false);
  });
  it('redondea a 6 decimales', () => {
    expect(redondearCoordenada(6.1712345678)).toBe(6.171235);
  });
});

describe('claveDePedido', () => {
  const items = [{ id: 'b', quantity: 1 }, { id: 'a', quantity: 2 }];
  it('es estable para el mismo carrito, sin importar el orden', () => {
    expect(claveDePedido('t1', 's1', items)).toBe(claveDePedido('t1', 's1', [...items].reverse()));
  });
  it('cambia si cambia el intento, la tienda o el carrito', () => {
    const base = claveDePedido('t1', 's1', items);
    expect(claveDePedido('t2', 's1', items)).not.toBe(base);
    expect(claveDePedido('t1', 's2', items)).not.toBe(base);
    expect(claveDePedido('t1', 's1', [{ id: 'a', quantity: 3 }, items[0]])).not.toBe(base);
  });
  it('nunca pasa de 120 caracteres (límite del servidor)', () => {
    const muchos = Array.from({ length: 80 }, (_, i) => ({ id: `producto-${i}`, quantity: 1 }));
    expect(claveDePedido('t1', 's1', muchos).length).toBeLessThanOrEqual(120);
  });
});

describe('total esperado vs servidor', () => {
  it('suma servicio y envío por defecto cuando la tienda no tiene zonas', () => {
    expect(totalEsperado({ subtotal: 20000, envio: null })).toBe(20000 + SERVICE_FEE + DELIVERY_BASE_FEE);
  });
  it('usa la tarifa elegida, suma impuestos y resta el descuento sin bajar de cero', () => {
    expect(totalEsperado({ subtotal: 10000, envio: 3000, impuesto: 1900, descuento: 1000 })).toBe(10000 + SERVICE_FEE + 3000 + 1900 - 1000);
    expect(totalEsperado({ subtotal: 1000, envio: 0, descuento: 999999 })).toBe(0);
  });
  it('diferenciaDeTotal devuelve la diferencia en pesos, 0 si no hay', () => {
    expect(diferenciaDeTotal(26000, 26000)).toBe(0);
    expect(diferenciaDeTotal('27000', 26000)).toBe(1000);
    expect(diferenciaDeTotal(undefined, 26000)).toBe(0);
  });
});
