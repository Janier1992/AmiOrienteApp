import { describe, it, expect, vi, beforeEach } from 'vitest';
import { crearRegistradorDeErrores, limpiarTexto, rutaActual } from '../errorReporter';

const esperarEnvio = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  window.location.hash = '#/checkout';
});

describe('rutaActual', () => {
  it('toma la ruta después de «#» y quita los parámetros', () => {
    expect(rutaActual({ hash: '#/productos?q=pan&token=abc' })).toBe('/productos');
  });
  it('reemplaza identificadores para que el mismo error se agrupe', () => {
    expect(rutaActual({ hash: '#/pedido/0a1b2c3d-1111-2222-3333-444455556666/detalle' })).toBe('/pedido/:id/detalle');
    expect(rutaActual({ hash: '#/tienda/123' })).toBe('/tienda/:id');
  });
  it('nunca incluye el fragmento con tokens que deja Supabase tras la ruta', () => {
    expect(rutaActual({ hash: '#/actualizar-contrasena#access_token=eyJabc.def.ghi&refresh_token=x&type=recovery' })).toBe('/actualizar-contrasena');
    expect(rutaActual({ hash: '#/auth/confirm?token_hash=abc#access_token=zzz' })).toBe('/auth/confirm');
  });
  it('sin hash es la portada', () => {
    expect(rutaActual({ hash: '' })).toBe('/');
  });
});

describe('limpiarTexto', () => {
  it('quita correos y números largos (teléfonos, documentos)', () => {
    expect(limpiarTexto('Falló para ana@correo.com tel 3001234567', 500)).toBe('Falló para [correo] tel [número]');
  });
  it('quita teléfonos con separadores', () => {
    expect(limpiarTexto('tel 300 123 4567 y 300-123-4567', 500)).toBe('tel [número] y [número]');
  });
  it('quita credenciales: JWT y parámetros de sesión', () => {
    const texto = limpiarTexto('Fallo con eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.firma y #access_token=abc123&refresh_token=def456', 500);
    expect(texto).not.toMatch(/eyJ|abc123|def456/);
    expect(texto).toContain('[token]');
  });
  it('no destruye cifras cortas útiles (líneas de código, versiones)', () => {
    expect(limpiarTexto('error en app.js:12:345 versión 1.2.3', 500)).toBe('error en app.js:12:345 versión 1.2.3');
  });
  it('recorta al máximo indicado', () => {
    expect(limpiarTexto('x'.repeat(900), 500)).toHaveLength(500);
  });
});

describe('crearRegistradorDeErrores', () => {
  it('envía el error con su origen, ruta limpia, traza y versión', async () => {
    const enviar = vi.fn().mockResolvedValue({});
    const { reportar } = crearRegistradorDeErrores({ enviar, version: 'abc1234' });
    reportar(new TypeError('total es undefined'), 'pantalla');
    await esperarEnvio();
    expect(enviar).toHaveBeenCalledWith(expect.objectContaining({
      p_message: 'total es undefined',
      p_source: 'pantalla',
      p_route: '/checkout',
      p_app_version: 'abc1234',
    }));
    expect(enviar.mock.calls[0][0].p_stack).toContain('TypeError');
  });

  it('acepta textos y objetos además de Error', () => {
    const enviar = vi.fn().mockResolvedValue({});
    const { reportar } = crearRegistradorDeErrores({ enviar });
    reportar('falló la red', 'promesa');
    reportar({ code: 'PGRST301' }, 'promesa');
    expect(enviar.mock.calls.map((c) => c[0].p_message)).toEqual(['falló la red', '{"code":"PGRST301"}']);
  });

  it('envía el mismo error una sola vez por sesión', () => {
    const enviar = vi.fn().mockResolvedValue({});
    const { reportar } = crearRegistradorDeErrores({ enviar });
    reportar(new Error('Repetido'));
    reportar(new Error('Repetido'));
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('no envía más de 10 errores por sesión', () => {
    const enviar = vi.fn().mockResolvedValue({});
    const { reportar } = crearRegistradorDeErrores({ enviar });
    for (let i = 0; i < 25; i += 1) reportar(new Error(`Error ${i}`));
    expect(enviar).toHaveBeenCalledTimes(10);
  });

  it('ignora ruido: errores genéricos de otros sitios, ResizeObserver y extensiones', () => {
    const enviar = vi.fn().mockResolvedValue({});
    const { reportar } = crearRegistradorDeErrores({ enviar });
    reportar('Script error.');
    reportar(new Error('ResizeObserver loop completed with undelivered notifications.'));
    const deExtension = new Error('algo');
    deExtension.stack = 'Error: algo\n    at chrome-extension://abc/content.js:1:1';
    reportar(deExtension);
    reportar('');
    expect(enviar).not.toHaveBeenCalled();
  });

  it('nunca rompe la app si el envío falla', async () => {
    const enviar = vi.fn().mockRejectedValue(new Error('sin red'));
    const { reportar } = crearRegistradorDeErrores({ enviar });
    expect(() => reportar(new Error('Fallo'))).not.toThrow();
    await esperarEnvio();
    const lanza = vi.fn(() => { throw new Error('explota'); });
    expect(() => crearRegistradorDeErrores({ enviar: lanza }).reportar(new Error('Otro'))).not.toThrow();
  });
});
