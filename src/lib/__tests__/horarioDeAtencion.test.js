import { describe, it, expect } from 'vitest';
import { estadoDeHorario } from '../horarioDeAtencion';

const a = (h, m = 0) => new Date(2026, 11, 15, h, m); // martes 15-dic-2026

describe('estado real según el horario escrito por el negocio', () => {
  it.each([
    ['8:00 AM - 8:00 PM', a(10), 'abierto'],
    ['8:00 AM - 8:00 PM', a(7, 59), 'cerrado'],
    ['8:00 AM - 8:00 PM', a(20), 'cerrado'],
    ['8:00 AM - 8:00 PM', a(19, 59), 'abierto'],
    ['08:00 - 20:00', a(12), 'abierto'],
    ['08:00 - 20:00', a(21), 'cerrado'],
    ['12:00 PM - 10:00 PM', a(23), 'cerrado'],
    ['12:00 PM - 10:00 PM', a(12), 'abierto'],
    ['8 am a 6 pm', a(9), 'abierto'],
    ['8:00 a.m. - 6:00 p.m.', a(19), 'cerrado'],
  ])('«%s» a las %s → %s', (texto, hora, esperado) => {
    expect(estadoDeHorario(texto, hora)).toBe(esperado);
  });

  it('un horario que cruza la medianoche se interpreta bien', () => {
    expect(estadoDeHorario('6:00 PM - 2:00 AM', a(23))).toBe('abierto');
    expect(estadoDeHorario('6:00 PM - 2:00 AM', a(1))).toBe('abierto');
    expect(estadoDeHorario('6:00 PM - 2:00 AM', a(12))).toBe('cerrado');
  });

  it.each([
    'Lun-Sáb 8:00 AM - 8:00 PM',
    'Domingos y festivos cerrado',
    'Abierto todos los días',
    '8:00 - 12:00 y 2:00 PM - 6:00 PM',
    '8 - 8 PM',
    'consultar',
    '',
    null,
    undefined,
    '25:00 - 26:00',
  ])('no inventa un estado cuando no se puede saber: «%s»', (texto) => {
    expect(estadoDeHorario(texto, a(10))).toBeNull();
  });
});
