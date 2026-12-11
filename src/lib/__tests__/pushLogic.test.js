import { describe, it, expect } from 'vitest';
import { recortar, destinatarioDelChat, avisoDeChat, avisoPedidoListo, esReciente } from '../../../supabase/functions/send-push/logic.js';

const pedido = { customer_id: 'cli' };
const entrega = { delivery_person_id: 'dom' };

describe('destinatarioDelChat', () => {
  it('si escribe el cliente, avisa al domiciliario', () => {
    expect(destinatarioDelChat('cli', pedido, entrega)).toMatchObject({ userId: 'dom', deQuien: 'cliente' });
  });
  it('si escribe el domiciliario, avisa al cliente', () => {
    expect(destinatarioDelChat('dom', pedido, entrega)).toMatchObject({ userId: 'cli', deQuien: 'domiciliario' });
  });
  it('un tercero no puede disparar avisos', () => {
    expect(destinatarioDelChat('otro', pedido, entrega)).toBeNull();
  });
  it('sin domiciliario asignado no hay a quién avisar', () => {
    expect(destinatarioDelChat('cli', pedido, null)).toBeNull();
  });
});

describe('textos', () => {
  it('recorta mensajes largos y espacios', () => {
    expect(recortar('  hola   mundo ')).toBe('hola mundo');
    expect(recortar('a'.repeat(200)).length).toBe(100);
  });
  it('arma el aviso del chat y del pedido listo', () => {
    expect(avisoDeChat('cliente', 'Ya bajo', 'p1')).toMatchObject({ title: 'Mensaje de tu cliente', body: 'Ya bajo', tag: 'chat-p1' });
    expect(avisoPedidoListo('Pizzería', 5000, 'p1').body).toContain('Pizzería');
    expect(avisoPedidoListo(null, 0, 'p1').body).toBe('Un negocio');
  });
});

describe('esReciente', () => {
  const ahora = Date.parse('2026-12-11T10:00:00Z');
  it('acepta hechos de hace segundos y rechaza los viejos o inválidos', () => {
    expect(esReciente('2026-12-11T09:59:30Z', ahora)).toBe(true);
    expect(esReciente('2026-12-11T09:50:00Z', ahora)).toBe(false);
    expect(esReciente('no es fecha', ahora)).toBe(false);
  });
});
