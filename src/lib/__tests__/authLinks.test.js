import { describe, it, expect } from 'vitest';
import { leerEnlaceDeCorreo } from '../authLinks';

describe('enlaces de los correos de Supabase', () => {
  it('reconoce un enlace vencido (otp_expired) dentro de una ruta con #', () => {
    const e = leerEnlaceDeCorreo('https://x.app/#/actualizar-contrasena#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid');
    expect(e.error).toBe('vencido');
    expect(e.conTokens).toBe(false);
  });
  it('reconoce otros errores', () => {
    expect(leerEnlaceDeCorreo('https://x.app/#error=server_error').error).toBe('otro');
  });
  it('reconoce el enlace con token_hash dentro de la ruta', () => {
    const e = leerEnlaceDeCorreo('https://x.app/#/actualizar-contrasena?token_hash=abc123&type=recovery');
    expect(e).toMatchObject({ tokenHash: 'abc123', tipo: 'recovery', error: null });
  });
  it('reconoce los tokens que entrega Supabase en el enlace clásico', () => {
    const e = leerEnlaceDeCorreo('https://x.app/#/actualizar-contrasena#access_token=aaa&refresh_token=bbb&type=recovery');
    expect(e.conTokens).toBe(true);
    expect(e.tipo).toBe('recovery');
  });
  it('una dirección normal no trae nada', () => {
    expect(leerEnlaceDeCorreo('https://x.app/#/productos')).toEqual({ tokenHash: null, tipo: null, conTokens: false, error: null });
  });
});
