/**
 * Lógica pura del recorrido de bienvenida (onboarding): qué guía corresponde a
 * cada pantalla, cuándo se muestra sola y dónde ubicar la tarjeta. Está separada
 * de los componentes para poder probarla sin navegador.
 */

/** Evento que dispara el botón «Ver recorrido» del encabezado y del menú. */
export const ONBOARDING_REPLAY_EVENT = 'onboarding-replay';

/** Guías disponibles. Cada una se muestra una sola vez por persona (ver guideKey). */
export const GUIDE_IDS = {
  HOME: 'home',
  CUSTOMER: 'customer_dashboard',
  STORE: 'store_dashboard',
  DELIVERY: 'delivery_dashboard',
};

/**
 * Guía que corresponde a una ruta (HashRouter: pathname sin el «#»).
 * @param {string} pathname
 * @returns {string|null}
 */
export function guideForPath(pathname) {
  const p = (pathname || '/').replace(/\/+$/, '') || '/';
  if (p === '/') return GUIDE_IDS.HOME;
  if (p === '/cliente/dashboard' || p.startsWith('/cliente/dashboard/')) return GUIDE_IDS.CUSTOMER;
  if (p === '/tienda/dashboard' || p.startsWith('/tienda/dashboard/')) return GUIDE_IDS.STORE;
  if (p === '/domiciliario/dashboard' || p.startsWith('/domiciliario/dashboard/')) return GUIDE_IDS.DELIVERY;
  return null;
}

/**
 * Clave con la que se recuerda que alguien ya vio una guía. Las personas con
 * cuenta la ven una vez por cuenta; quien aún no ingresó, una vez por dispositivo.
 */
export const guideKey = (guideId, userId) => `${guideId}:${userId || 'guest'}`;

/**
 * Guías que la cuenta ya vio en cualquier dispositivo (se guardan en los datos de la
 * cuenta, user_metadata.onboarding_seen = { [guía]: fecha }).
 */
export const seenInAccount = (user, guideId) => !!user?.user_metadata?.onboarding_seen?.[guideId];

/**
 * Valor de onboarding_seen a guardar en la cuenta: lo que ya tenía más lo que se ve
 * en este dispositivo para esa persona. Se arma de lo local para no pisar guías
 * anotadas desde otro dispositivo mientras la sesión no se ha refrescado.
 */
export function buildAccountSeen(user, seen) {
  const merged = { ...(user?.user_metadata?.onboarding_seen || {}) };
  const sufijo = `:${user?.id}`;
  Object.entries(seen || {}).forEach(([key, fecha]) => {
    if (user?.id && key.endsWith(sufijo)) merged[key.slice(0, -sufijo.length)] = fecha;
  });
  return merged;
}

/**
 * ¿Debe lanzarse sola esta guía? La portada es para quien aún no ingresó; los
 * paneles, para la persona con cuenta, la primera vez que entra a su panel.
 */
export function shouldAutoStart({ guideId, user, authLoading, seen }) {
  if (!guideId || authLoading) return false;
  if (guideId === GUIDE_IDS.HOME ? !!user : !user) return false;
  if (user && seenInAccount(user, guideId)) return false;
  return !seen?.[guideKey(guideId, user?.id)];
}

/**
 * Primer elemento del selector que se ve de verdad en pantalla (no oculto con
 * display/visibility ni fuera del área visible, p. ej. un menú lateral cerrado en
 * el celular). Así una misma guía funciona en celular y en computador.
 * @param {string} selector
 * @param {Document} [doc]
 * @returns {Element|null}
 */
export function findVisibleTarget(selector, doc = document) {
  if (!selector) return null;
  const view = doc.defaultView || window;
  for (const el of doc.querySelectorAll(selector)) {
    const style = view.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= view.innerWidth || r.top >= view.innerHeight + 4000) continue;
    return el;
  }
  return null;
}

/** Pasos que se pueden mostrar ahora: los sin elemento (centrados) y los que se ven. */
export function resolveSteps(steps, doc = document) {
  return (steps || []).filter((s) => !s.target || findVisibleTarget(s.target, doc));
}

const CARD_WIDTH = 320;
const GAP = 14;
const EDGE = 12;

/**
 * Dónde poner la tarjeta respecto al elemento resaltado, siempre dentro de la pantalla.
 * En pantallas angostas se ancla arriba o abajo para no tapar el elemento.
 * @param {{top:number,left:number,width:number,height:number}|null} rect - en coordenadas de la ventana
 * @param {{width:number,height:number}} viewport
 * @param {'top'|'bottom'|'left'|'right'} [prefer]
 */
export function computeCardPosition(rect, viewport, prefer = 'bottom') {
  const { width: vw, height: vh } = viewport;
  if (!rect) return { mode: 'center' };
  // Elemento enorme (p. ej. todo el contenido del panel): la tarjeta va anclada abajo.
  if (rect.height > vh * 0.6 || (rect.width > vw * 0.9 && rect.height > vh * 0.35)) return { mode: 'dock', edge: 'bottom' };
  if (vw < 640) {
    const centerY = rect.top + rect.height / 2;
    return { mode: 'dock', edge: centerY > vh * 0.5 ? 'top' : 'bottom' };
  }
  const cardH = 200;
  const room = {
    bottom: vh - (rect.top + rect.height) - GAP - EDGE,
    top: rect.top - GAP - EDGE,
    right: vw - (rect.left + rect.width) - GAP - EDGE,
    left: rect.left - GAP - EDGE,
  };
  const fits = (side) => (side === 'top' || side === 'bottom' ? room[side] >= cardH : room[side] >= CARD_WIDTH);
  const order = [prefer, 'bottom', 'top', 'right', 'left'];
  const side = order.find(fits) || order.reduce((a, b) => (room[b] > room[a] ? b : a));
  const clampX = (x) => Math.min(Math.max(EDGE, x), vw - CARD_WIDTH - EDGE);
  const clampY = (y) => Math.min(Math.max(EDGE, y), vh - cardH - EDGE);
  let top;
  let left;
  if (side === 'bottom') { top = rect.top + rect.height + GAP; left = rect.left + rect.width / 2 - CARD_WIDTH / 2; }
  else if (side === 'top') { top = rect.top - GAP - cardH; left = rect.left + rect.width / 2 - CARD_WIDTH / 2; }
  else if (side === 'right') { top = rect.top; left = rect.left + rect.width + GAP; }
  else { top = rect.top; left = rect.left - GAP - CARD_WIDTH; }
  return { mode: 'float', side, top: clampY(top), left: clampX(left), width: CARD_WIDTH };
}
