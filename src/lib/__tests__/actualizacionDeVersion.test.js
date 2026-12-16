import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  iniciarActualizacionDeVersion, estaEscribiendo, enRutaSensible,
  MIN_ENTRE_BUSQUEDAS_MS, INTERVALO_BUSQUEDA_MS,
} from '../actualizacionDeVersion';

// Entorno falso: un EventTarget por cada objeto que el módulo escucha.
const montar = ({ controlador = true, ruta = '#/', escribiendo = false, visible = true } = {}) => {
  const sw = Object.assign(new EventTarget(), { controller: controlador ? {} : null });
  const registro = { update: vi.fn().mockResolvedValue(undefined) };
  sw.ready = Promise.resolve(registro);
  const documento = Object.assign(new EventTarget(), {
    visibilityState: visible ? 'visible' : 'hidden',
    activeElement: escribiendo ? { tagName: 'INPUT' } : { tagName: 'BODY' },
  });
  let intervalo;
  const ventana = Object.assign(new EventTarget(), {
    location: { hash: ruta, pathname: '/', reload: vi.fn() },
    setInterval: (fn) => { intervalo = fn; return 1; },
    clearInterval: vi.fn(),
  });
  let t = 1_000_000;
  const recargar = vi.fn(() => true);
  const notificar = vi.fn();
  const detener = iniciarActualizacionDeVersion({
    navegador: { serviceWorker: sw }, documento, ventana, ahora: () => t, recargar, notificar,
  });
  return { sw, registro, documento, ventana, recargar, notificar, detener, avanzar: (ms) => { t += ms; }, tic: () => intervalo() };
};
const listo = () => new Promise((r) => setTimeout(r, 0));

describe('actualizacionDeVersion', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sin service worker no hace nada', () => {
    const detener = iniciarActualizacionDeVersion({ navegador: {}, documento: {}, ventana: {} });
    expect(typeof detener).toBe('function');
    detener();
  });

  it('busca una actualización al iniciar y al volver a primer plano, con un mínimo entre búsquedas', async () => {
    const e = montar();
    await listo();
    expect(e.registro.update).toHaveBeenCalledTimes(1);
    e.documento.dispatchEvent(new Event('visibilitychange'));
    expect(e.registro.update).toHaveBeenCalledTimes(1); // demasiado pronto
    e.avanzar(MIN_ENTRE_BUSQUEDAS_MS + 1);
    e.documento.dispatchEvent(new Event('visibilitychange'));
    expect(e.registro.update).toHaveBeenCalledTimes(2);
  });

  it('no busca si la app pasa a segundo plano', async () => {
    const e = montar();
    await listo();
    e.avanzar(MIN_ENTRE_BUSQUEDAS_MS + 1);
    e.documento.visibilityState = 'hidden';
    e.documento.dispatchEvent(new Event('visibilitychange'));
    expect(e.registro.update).toHaveBeenCalledTimes(1);
  });

  it('busca al recuperar la red y cada 30 minutos con la app visible', async () => {
    const e = montar();
    await listo();
    e.avanzar(MIN_ENTRE_BUSQUEDAS_MS + 1);
    e.ventana.dispatchEvent(new Event('online'));
    expect(e.registro.update).toHaveBeenCalledTimes(2);
    e.tic();
    expect(e.registro.update).toHaveBeenCalledTimes(3);
    expect(INTERVALO_BUSQUEDA_MS).toBe(30 * 60 * 1000);
  });

  it('un error al buscar (sin red) no se propaga', async () => {
    const e = montar();
    await listo();
    e.registro.update.mockRejectedValue(new Error('offline'));
    e.avanzar(MIN_ENTRE_BUSQUEDAS_MS + 1);
    expect(() => e.documento.dispatchEvent(new Event('visibilitychange'))).not.toThrow();
    await listo();
  });

  it('la primera instalación (sin controlador previo) no recarga', async () => {
    const e = montar({ controlador: false });
    await listo();
    e.sw.dispatchEvent(new Event('controllerchange'));
    expect(e.recargar).not.toHaveBeenCalled();
    expect(e.notificar).not.toHaveBeenCalled();
  });

  it('una actualización sin interrumpir nada recarga', async () => {
    const e = montar();
    await listo();
    e.sw.dispatchEvent(new Event('controllerchange'));
    expect(e.recargar).toHaveBeenCalledTimes(1);
    expect(e.notificar).not.toHaveBeenCalled();
  });

  it('si la persona está escribiendo avisa con botón y no recarga', async () => {
    const e = montar({ escribiendo: true });
    await listo();
    e.sw.dispatchEvent(new Event('controllerchange'));
    expect(e.recargar).not.toHaveBeenCalled();
    expect(e.notificar).toHaveBeenCalledTimes(1);
    e.notificar.mock.calls[0][0].alActualizar();
    expect(e.ventana.location.reload).toHaveBeenCalledTimes(1);
  });

  it.each(['#/checkout', '#/pago-resultado?order_id=1', '#/tienda/registro', '#/cliente/register'])(
    'en %s avisa en vez de recargar', async (ruta) => {
      const e = montar({ ruta });
      await listo();
      e.sw.dispatchEvent(new Event('controllerchange'));
      expect(e.recargar).not.toHaveBeenCalled();
      expect(e.notificar).toHaveBeenCalledTimes(1);
    });

  it('detener quita los escuchas', async () => {
    const e = montar();
    await listo();
    e.detener();
    e.sw.dispatchEvent(new Event('controllerchange'));
    expect(e.recargar).not.toHaveBeenCalled();
    expect(e.ventana.clearInterval).toHaveBeenCalled();
  });
});

describe('ayudas', () => {
  it('estaEscribiendo detecta campos de formulario', () => {
    expect(estaEscribiendo({ activeElement: { tagName: 'TEXTAREA' } })).toBe(true);
    expect(estaEscribiendo({ activeElement: { tagName: 'DIV', isContentEditable: true } })).toBe(true);
    expect(estaEscribiendo({ activeElement: { tagName: 'BUTTON' } })).toBe(false);
  });
  it('enRutaSensible reconoce checkout, pago y registro', () => {
    expect(enRutaSensible({ hash: '#/checkout', pathname: '/' })).toBe(true);
    expect(enRutaSensible({ hash: '#/productos', pathname: '/' })).toBe(false);
  });
});
