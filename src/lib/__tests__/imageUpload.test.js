import { describe, it, expect, vi } from 'vitest';
import {
  nombreSeguro, rutaDeImagen, validarImagen, prepararImagen, mensajeErrorDeSubida, subirImagenPublica, IMAGEN_MAX_BYTES,
} from '../imageUpload';

const archivo = (nombre, tipo, bytes) => new File([new Uint8Array(bytes)], nombre, { type: tipo });
const STORE = '11111111-2222-3333-4444-555555555555';

describe('rutas de imágenes', () => {
  it('limpia el nombre del archivo', () => {
    expect(nombreSeguro('Mi foto (1) ñandú.JPG')).toBe('Mi_foto__1___and_.JPG');
    expect(nombreSeguro('../../etc/passwd')).not.toContain('/');
    expect(nombreSeguro('')).toBe('imagen');
  });

  it('la ruta siempre empieza por la carpeta del negocio (lo que exige la base de datos)', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
    expect(rutaDeImagen(STORE, 'plato.jpg')).toBe(`${STORE}/1700000000000_plato.jpg`);
    expect(rutaDeImagen(STORE, 'logo.png', 'logos')).toBe(`${STORE}/logos/1700000000000_logo.png`);
    expect(rutaDeImagen(STORE, 'logo.png', '/logos/')).toBe(`${STORE}/logos/1700000000000_logo.png`);
    vi.restoreAllMocks();
  });

  it('sin negocio no inventa una ruta', () => {
    expect(() => rutaDeImagen(undefined, 'x.jpg')).toThrow(/negocio/);
  });
});

describe('validación y preparación', () => {
  it('acepta JPG, PNG y WebP; rechaza otros formatos y archivos enormes', () => {
    expect(validarImagen(archivo('a.jpg', 'image/jpeg', 10))).toBeNull();
    expect(validarImagen(archivo('a.png', 'image/png', 10))).toBeNull();
    expect(validarImagen(archivo('a.webp', 'image/webp', 10))).toBeNull();
    expect(validarImagen(archivo('a.gif', 'image/gif', 10))).toMatch(/JPG, PNG o WebP/);
    expect(validarImagen(archivo('a.pdf', 'application/pdf', 10))).toMatch(/JPG, PNG o WebP/);
    expect(validarImagen(null)).toMatch(/Selecciona/);
    expect(validarImagen(archivo('a.jpg', 'image/jpeg', IMAGEN_MAX_BYTES * 4 + 1))).toMatch(/demasiado grande/);
  });

  it('una imagen liviana se sube tal cual; si el navegador no puede comprimir, se devuelve la original', async () => {
    const chica = archivo('a.jpg', 'image/jpeg', 1000);
    expect(await prepararImagen(chica)).toBe(chica);
    const grande = archivo('b.jpg', 'image/jpeg', 2 * 1024 * 1024);
    expect(await prepararImagen(grande, { esperaMs: 50 })).toBe(grande); // jsdom no decodifica: tras la espera cae al original
  });

  it('rechaza un formato no permitido antes de intentar subir', async () => {
    await expect(prepararImagen(archivo('a.gif', 'image/gif', 10))).rejects.toThrow(/JPG, PNG o WebP/);
  });
});

describe('mensajes de error de Storage', () => {
  it('traduce permisos, formato y tamaño', () => {
    expect(mensajeErrorDeSubida({ message: 'new row violates row-level security policy' })).toMatch(/No tienes permiso/);
    expect(mensajeErrorDeSubida({ message: 'mime type image/gif is not supported' })).toMatch(/Formato no permitido/);
    expect(mensajeErrorDeSubida({ message: 'The object exceeded the maximum allowed size' })).toMatch(/demasiado pesada/);
    expect(mensajeErrorDeSubida({ message: 'timeout' })).toMatch(/No se pudo subir la imagen: timeout/);
  });
});

describe('subirImagenPublica', () => {
  const clienteFalso = (resultado) => {
    const upload = vi.fn().mockResolvedValue(resultado);
    const getPublicUrl = vi.fn((ruta) => ({ data: { publicUrl: `https://cdn.test/${ruta}` } }));
    return { upload, getPublicUrl, supabase: { storage: { from: vi.fn(() => ({ upload, getPublicUrl })) } } };
  };

  it('sube al bucket con el tipo correcto y devuelve la URL pública', async () => {
    const f = clienteFalso({ data: { path: `${STORE}/1_a.jpg` }, error: null });
    const url = await subirImagenPublica(f.supabase, archivo('a.jpg', 'image/jpeg', 100), `${STORE}/1_a.jpg`);
    expect(f.supabase.storage.from).toHaveBeenCalledWith('product-images');
    expect(f.upload).toHaveBeenCalledWith(`${STORE}/1_a.jpg`, expect.any(File), { contentType: 'image/jpeg', upsert: false });
    expect(url).toBe(`https://cdn.test/${STORE}/1_a.jpg`);
  });

  it('un error de permisos llega como mensaje claro', async () => {
    const f = clienteFalso({ data: null, error: { message: 'new row violates row-level security policy for table "objects"' } });
    await expect(subirImagenPublica(f.supabase, archivo('a.jpg', 'image/jpeg', 100), 'logos/x.jpg')).rejects.toThrow(/No tienes permiso/);
  });
});
