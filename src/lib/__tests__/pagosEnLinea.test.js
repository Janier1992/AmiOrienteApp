import { describe, it, expect, vi } from 'vitest';
import { leerRetornoDePago, resultadoDelPago } from '../pagosEnLinea';

vi.mock('@/lib/customSupabaseClient', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

const PEDIDO = '11111111-2222-3333-4444-555555555555';

describe('retorno de Wompi', () => {
  it('lee pedido y transacción, con «&» o con «?» antes del id', () => {
    expect(leerRetornoDePago(`?order_id=${PEDIDO}&id=1234-abcd`)).toEqual({ pedido: PEDIDO, transaccion: '1234-abcd' });
    expect(leerRetornoDePago(`?order_id=${PEDIDO}?id=1234-abcd`)).toEqual({ pedido: PEDIDO, transaccion: '1234-abcd' });
    expect(leerRetornoDePago(`?order_id=${PEDIDO}`)).toEqual({ pedido: PEDIDO, transaccion: null });
    expect(leerRetornoDePago('')).toEqual({ pedido: null, transaccion: null });
  });
  it('ignora valores que no parecen un pedido', () => {
    expect(leerRetornoDePago('?order_id=<script>').pedido).toBeNull();
  });
});

describe('resultado del pago', () => {
  it('traduce el estado del pago y del pedido', () => {
    expect(resultadoDelPago({ pedido: 'Pendiente', pago: 'APPROVED' })).toBe('aprobado');
    expect(resultadoDelPago({ pedido: 'Esperando pago', pago: 'PENDING' })).toBe('pendiente');
    expect(resultadoDelPago({ pedido: 'Esperando pago', pago: 'DECLINED' })).toBe('rechazado');
    expect(resultadoDelPago({ pedido: 'Cancelado', pago: 'ERROR' })).toBe('cancelado');
    expect(resultadoDelPago({ pedido: null, pago: null })).toBe('pendiente');
  });
});
