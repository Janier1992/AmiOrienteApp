import { describe, it, expect } from 'vitest';
import { FALLBACK_PLANS, describePrice, describeCommission, describeTeamLimit, formatCOP } from '../plans';
import { PLATFORM_COMMISSION_PERCENT } from '@/lib/constants';

describe('plans · modelo único: todo por comisión', () => {
  const [unico] = FALLBACK_PLANS;

  it('hay un solo plan, sin mensualidad, con comisión del 12 % y equipo de hasta 10', () => {
    expect(FALLBACK_PLANS).toHaveLength(1);
    expect(describePrice(unico)).toEqual({ amount: 'Gratis', suffix: '' });
    expect(unico.commission_percent).toBe(12);
    expect(unico.max_team_members).toBe(10);
  });

  it('formatea pesos colombianos', () => {
    expect(formatCOP(59900).replace(/\s/g, '')).toBe('$59.900');
  });

  it('describe la comisión y el límite de equipo', () => {
    expect(describeCommission(unico)).toBe('12 % por venta');
    expect(describeCommission({ commission_percent: 0 })).toBe('Sin comisión por venta');
    expect(describeTeamLimit(unico)).toBe('Hasta 10 personas');
    expect(describeTeamLimit({ max_team_members: null })).toBe('Equipo ilimitado');
  });

  it('la constante de comisión de la plataforma coincide con el plan (una sola cifra)', () => {
    expect(PLATFORM_COMMISSION_PERCENT).toBe(unico.commission_percent / 100);
  });
});
