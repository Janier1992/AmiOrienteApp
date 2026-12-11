import { describe, it, expect, vi } from 'vitest';
import { claveAUint8 } from '../pushNotifications';

vi.mock('@/lib/customSupabaseClient', () => ({ supabase: {} }));

describe('claveAUint8', () => {
  it('convierte base64 url (sin relleno, con - y _) en bytes', () => {
    // «-_8» en base64 url equivale a los bytes 0xFB 0xFF
    expect(Array.from(claveAUint8('-_8'))).toEqual([0xfb, 0xff]);
  });
  it('conserva la longitud de una clave pública típica (65 bytes)', () => {
    const base64 = btoa(String.fromCharCode(...new Array(65).fill(4))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(claveAUint8(base64).length).toBe(65);
  });
});
