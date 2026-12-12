// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import {
  aCentavos, ambienteDeLlave, checksumDeEvento, crearReferencia, eventoEsAutentico, extraerTransaccion,
  firmaDeIntegridad, igualesEnTiempoConstante, sha256Hex, urlBaseApi, urlDelCheckout,
} from '../../../supabase/functions/_shared/wompi.js';

const sha = (t) => createHash('sha256').update(t).digest('hex');

describe('Wompi · montos y ambiente', () => {
  it('convierte pesos a centavos sin errores de decimales', () => {
    expect(aCentavos(26000)).toBe(2600000);
    expect(aCentavos(19999.99)).toBe(1999999);
    expect(aCentavos('1500')).toBe(150000);
  });
  it('reconoce producción y pruebas por la llave pública', () => {
    expect(ambienteDeLlave('pub_prod_abc')).toBe('production');
    expect(ambienteDeLlave('pub_test_abc')).toBe('sandbox');
    expect(ambienteDeLlave('otra')).toBe('desconocido');
    expect(urlBaseApi('pub_test_abc')).toBe('https://sandbox.wompi.co/v1');
    expect(urlBaseApi('pub_prod_abc')).toBe('https://production.wompi.co/v1');
  });
});

describe('Wompi · firma de integridad', () => {
  it('es SHA256(referencia + centavos + moneda + secreto)', async () => {
    const firma = await firmaDeIntegridad({ referencia: 'AMIO-REF-1', montoEnCentavos: 2345000, moneda: 'COP', secreto: 's' });
    expect(firma).toBe(sha('AMIO-REF-12345000COPs'));
    expect(firma).toHaveLength(64);
  });
  it('cambia si cambia el monto, la referencia o el secreto', async () => {
    const base = { referencia: 'R1', montoEnCentavos: 100, secreto: 's' };
    const a = await firmaDeIntegridad(base);
    expect(await firmaDeIntegridad({ ...base, montoEnCentavos: 101 })).not.toBe(a);
    expect(await firmaDeIntegridad({ ...base, referencia: 'R2' })).not.toBe(a);
    expect(await firmaDeIntegridad({ ...base, secreto: 'x' })).not.toBe(a);
  });
  it('sha256Hex coincide con la implementación de Node', async () => {
    expect(await sha256Hex('hola')).toBe(sha('hola'));
  });
});

describe('Wompi · referencia y URL del checkout', () => {
  it('la referencia es única por intento y corta', () => {
    const a = crearReferencia('11111111-2222-3333-4444-555555555555', 1000);
    const b = crearReferencia('11111111-2222-3333-4444-555555555555', 2000);
    expect(a).not.toBe(b);
    expect(a.length).toBeLessThanOrEqual(64);
    expect(a.startsWith('AMIO-111111112222-')).toBe(true);
  });
  it('arma la URL con todos los parámetros', () => {
    const url = new URL(urlDelCheckout({ llavePublica: 'pub_test_x', referencia: 'R1', montoEnCentavos: 2600000, firma: 'abc', urlRetorno: 'https://app.test/pago-resultado.html?order_id=9' }));
    expect(url.origin + url.pathname).toBe('https://checkout.wompi.co/p/');
    expect(url.searchParams.get('public-key')).toBe('pub_test_x');
    expect(url.searchParams.get('currency')).toBe('COP');
    expect(url.searchParams.get('amount-in-cents')).toBe('2600000');
    expect(url.searchParams.get('reference')).toBe('R1');
    expect(url.searchParams.get('signature:integrity')).toBe('abc');
    expect(url.searchParams.get('redirect-url')).toBe('https://app.test/pago-resultado.html?order_id=9');
  });
});

describe('Wompi · autenticidad de los eventos', () => {
  const evento = {
    event: 'transaction.updated',
    data: { transaction: { id: 'tx-1', status: 'APPROVED', amount_in_cents: 2600000, reference: 'R1', currency: 'COP', payment_method_type: 'NEQUI' } },
    timestamp: 1765500000,
    signature: { properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], checksum: '' },
  };
  const checksumBueno = sha('tx-1APPROVED26000001765500000secreto_eventos');

  it('calcula el checksum con los valores en el orden de signature.properties', async () => {
    expect(await checksumDeEvento(evento, 'secreto_eventos')).toBe(checksumBueno);
  });
  it('acepta un evento con checksum correcto (en el cuerpo o en la cabecera)', async () => {
    expect(await eventoEsAutentico({ ...evento, signature: { ...evento.signature, checksum: checksumBueno } }, 'secreto_eventos')).toBe(true);
    expect(await eventoEsAutentico(evento, 'secreto_eventos', checksumBueno.toUpperCase())).toBe(true);
  });
  it('rechaza checksum falso, secreto equivocado, evento alterado o sin firma', async () => {
    const firmado = { ...evento, signature: { ...evento.signature, checksum: checksumBueno } };
    expect(await eventoEsAutentico({ ...evento, signature: { ...evento.signature, checksum: 'f'.repeat(64) } }, 'secreto_eventos')).toBe(false);
    expect(await eventoEsAutentico(firmado, 'otro_secreto')).toBe(false);
    const alterado = structuredClone(firmado);
    alterado.data.transaction.amount_in_cents = 100;
    expect(await eventoEsAutentico(alterado, 'secreto_eventos')).toBe(false);
    expect(await eventoEsAutentico({ ...evento, signature: undefined }, 'secreto_eventos')).toBe(false);
    expect(await eventoEsAutentico(firmado, '')).toBe(false);
  });
  it('compara en tiempo constante', () => {
    expect(igualesEnTiempoConstante('abc', 'abc')).toBe(true);
    expect(igualesEnTiempoConstante('abc', 'abd')).toBe(false);
    expect(igualesEnTiempoConstante('abc', 'abcd')).toBe(false);
  });
  it('extrae la transacción del evento y de la respuesta de la API', () => {
    expect(extraerTransaccion(evento)).toEqual({ id: 'tx-1', referencia: 'R1', estado: 'APPROVED', montoEnCentavos: 2600000, moneda: 'COP', metodo: 'NEQUI' });
    expect(extraerTransaccion({ data: { id: 'tx-2', reference: 'R2', status: 'declined', amount_in_cents: 5, currency: 'COP' } }))
      .toMatchObject({ id: 'tx-2', referencia: 'R2', estado: 'DECLINED' });
    expect(extraerTransaccion(null)).toBeNull();
  });
});
