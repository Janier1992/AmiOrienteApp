import { describe, it, expect, afterEach } from 'vitest';
import { buildAccountSeen, computeCardPosition, findVisibleTarget, GUIDE_IDS, guideForPath, guideKey, resolveSteps, shouldAutoStart } from '../onboarding';

const rectDe = (r) => () => ({ top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, ...r });

describe('guideForPath', () => {
  it('asigna la guía de cada pantalla', () => {
    expect(guideForPath('/')).toBe(GUIDE_IDS.HOME);
    expect(guideForPath('/cliente/dashboard')).toBe(GUIDE_IDS.CUSTOMER);
    expect(guideForPath('/cliente/dashboard/')).toBe(GUIDE_IDS.CUSTOMER);
    expect(guideForPath('/tienda/dashboard/productos')).toBe(GUIDE_IDS.STORE);
    expect(guideForPath('/domiciliario/dashboard')).toBe(GUIDE_IDS.DELIVERY);
  });
  it('no hay guía en las demás pantallas (login, productos, admin…)', () => {
    ['/productos', '/cliente/login', '/tienda/registro', '/admin', '/terminos'].forEach((p) => expect(guideForPath(p)).toBeNull());
  });
});

describe('shouldAutoStart (una sola vez, por persona)', () => {
  const base = { authLoading: false, seen: {} };
  it('la portada es para quien aún no ingresó', () => {
    expect(shouldAutoStart({ ...base, guideId: 'home', user: null })).toBe(true);
    expect(shouldAutoStart({ ...base, guideId: 'home', user: { id: 'u1' } })).toBe(false);
  });
  it('los paneles son solo para quien tiene sesión', () => {
    expect(shouldAutoStart({ ...base, guideId: 'customer_dashboard', user: { id: 'u1' } })).toBe(true);
    expect(shouldAutoStart({ ...base, guideId: 'store_dashboard', user: null })).toBe(false);
  });
  it('no se repite si ya se vio, pero otra cuenta sí la ve', () => {
    const seen = { [guideKey('store_dashboard', 'u1')]: 'x', 'home:guest': 'x' };
    expect(shouldAutoStart({ authLoading: false, seen, guideId: 'store_dashboard', user: { id: 'u1' } })).toBe(false);
    expect(shouldAutoStart({ authLoading: false, seen, guideId: 'store_dashboard', user: { id: 'u2' } })).toBe(true);
    expect(shouldAutoStart({ authLoading: false, seen, guideId: 'home', user: null })).toBe(false);
  });
  it('espera a que termine de cargar la sesión', () => {
    expect(shouldAutoStart({ ...base, authLoading: true, guideId: 'home', user: null })).toBe(false);
  });
});

describe('findVisibleTarget / resolveSteps', () => {
  afterEach(() => { document.body.innerHTML = ''; delete Element.prototype.getBoundingClientRect; });
  const montar = (html, rect) => {
    document.body.innerHTML = html;
    Element.prototype.getBoundingClientRect = rect;
  };
  it('encuentra el elemento visible y omite el oculto o fuera de pantalla', () => {
    montar('<div data-tour="a" style="display:none"></div><div data-tour="a" id="ok"></div>', rectDe({ top: 10, left: 10, width: 100, height: 30, right: 110, bottom: 40 }));
    expect(findVisibleTarget('[data-tour="a"]')?.id).toBe('ok');
  });
  it('un menú lateral cerrado (fuera de la pantalla a la izquierda) no cuenta', () => {
    montar('<aside data-tour="nav"></aside>', rectDe({ top: 0, left: -300, width: 256, height: 600, right: -44, bottom: 600 }));
    expect(findVisibleTarget('[data-tour="nav"]')).toBeNull();
  });
  it('resolveSteps conserva los pasos centrados y los que se ven', () => {
    montar('<div data-tour="x"></div>', rectDe({ top: 5, left: 5, width: 50, height: 20, right: 55, bottom: 25 }));
    const pasos = resolveSteps([{ title: 'centro' }, { target: '[data-tour="x"]', title: 'ok' }, { target: '[data-tour="no-existe"]', title: 'omitido' }]);
    expect(pasos.map((p) => p.title)).toEqual(['centro', 'ok']);
  });
});

describe('computeCardPosition', () => {
  const pc = { width: 1280, height: 800 };
  const celular = { width: 390, height: 800 };
  it('sin elemento, centrada', () => expect(computeCardPosition(null, pc).mode).toBe('center'));
  it('en el celular se ancla arriba o abajo según dónde esté el elemento', () => {
    expect(computeCardPosition({ top: 60, left: 20, width: 300, height: 40 }, celular)).toEqual({ mode: 'dock', edge: 'bottom' });
    expect(computeCardPosition({ top: 700, left: 20, width: 300, height: 60 }, celular)).toEqual({ mode: 'dock', edge: 'top' });
  });
  it('un elemento enorme ancla la tarjeta abajo', () => {
    expect(computeCardPosition({ top: 0, left: 0, width: 1000, height: 700 }, pc).mode).toBe('dock');
  });
  it('una barra ancha y baja (menú inferior) no se trata como elemento enorme', () => {
    expect(computeCardPosition({ top: 735, left: 0, width: 390, height: 65 }, celular)).toEqual({ mode: 'dock', edge: 'top' });
  });
  it('en pantalla grande la tarjeta queda dentro de la ventana y respeta la preferencia', () => {
    const p = computeCardPosition({ top: 100, left: 20, width: 200, height: 40 }, pc, 'bottom');
    expect(p.mode).toBe('float');
    expect(p.side).toBe('bottom');
    expect(p.left).toBeGreaterThanOrEqual(12);
    expect(p.left + p.width).toBeLessThanOrEqual(pc.width - 12);
  });
  it('si no cabe abajo, la pone arriba', () => {
    expect(computeCardPosition({ top: 720, left: 500, width: 100, height: 40 }, pc, 'bottom').side).toBe('top');
  });
});

describe('recordar en la cuenta', () => {
  it('una guía vista en la cuenta no se lanza sola, aunque el dispositivo sea nuevo', () => {
    const user = { id: 'u1', user_metadata: { onboarding_seen: { store_dashboard: 'x' } } };
    expect(shouldAutoStart({ authLoading: false, seen: {}, guideId: 'store_dashboard', user })).toBe(false);
    expect(shouldAutoStart({ authLoading: false, seen: {}, guideId: 'customer_dashboard', user })).toBe(true);
  });
  it('buildAccountSeen conserva lo anterior y suma lo de este dispositivo, solo de esa persona', () => {
    const user = { id: 'u1', user_metadata: { role: 'tienda', onboarding_seen: { store_dashboard: 'a' } } };
    const seen = { 'customer_dashboard:u1': 'b', 'home:guest': 'c', 'customer_dashboard:u2': 'd' };
    expect(buildAccountSeen(user, seen)).toEqual({ store_dashboard: 'a', customer_dashboard: 'b' });
  });
  it('sin sesión no hay nada que guardar', () => {
    expect(buildAccountSeen(null, { 'home:guest': 'c' })).toEqual({});
  });
});
