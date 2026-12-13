import { getStoreTypeConfig } from '@/config/storeTypes';
import { pluralizar } from '@/lib/plural';

/**
 * Catálogo de todos los módulos (tabs) que puede tener un dashboard de
 * tienda, con su etiqueta legible. Usado por:
 *  - UniversalStoreDashboard: para filtrar qué tabs renderizar según
 *    store.disabled_modules.
 *  - AdminDashboard: para mostrar los checkboxes de "mostrar/ocultar"
 *    por negocio.
 *
 * Las claves deben coincidir exactamente con las de FEATURE_TABS (en
 * UniversalStoreDashboard.jsx) y con el `path` de cada entrada en
 * COMMON_TABS.
 */

// Específicos por vertical (solo aplican si esa tienda los tiene habilitados
// en su configuración de storeTypes.js).
export const FEATURE_MODULE_LABELS = {
    products: 'Productos',
    orders: 'Pedidos',
    pos: 'Punto de Venta',
    tables: 'Mesas',
    menu: 'Menú Digital',
    maintenance: 'Mantenimiento',
    inventory: 'Inventario Rápido',
    harvests: 'Cosechas',
    volume_orders: 'Pedidos Mayoristas',
    rooms: 'Habitaciones',
    bookings: 'Reservas',
    reception: 'Recepción',
    guests: 'Huéspedes',
    automation: 'Entrenador Virtual',
};

// Comunes a toda tienda (COMMON_TABS), excepto Configuración y Soporte que
// siempre permanecen visibles.
export const COMMON_MODULE_LABELS = {
    finanzas: 'Finanzas',
    clientes: 'Clientes',
    descuentos: 'Descuentos',
    analiticas: 'Analíticas',
    pagos: 'Pagos',
    envios: 'Envíos',
    impuestos: 'Impuestos',
    equipo: 'Equipo',
    suscripcion: 'Comisión',
};

export const MODULE_CATALOG = {
    ...FEATURE_MODULE_LABELS,
    ...COMMON_MODULE_LABELS,
};

/** Claves de todos los módulos que un administrador puede ocultar (resumen, configuración y soporte no). */
export const CLAVES_OCULTABLES = Object.keys(MODULE_CATALOG);

/** Secciones que siempre se ven y no se administran desde el portal. */
export const SECCIONES_FIJAS = [
    { key: 'overview', label: 'Resumen' },
    { key: 'configuracion', label: 'Configuración' },
    { key: 'soporte', label: 'Soporte' },
];

/** Configuración del nicho de un negocio (la misma para el menú y para el portal). */
export const nichoDeTienda = (store) =>
    getStoreTypeConfig(store?.service_categories?.name || store?.category);

/**
 * Nombre con el que se ve un módulo: el mismo en el menú del negocio y en el portal.
 * Respeta la terminología del nicho (p. ej. «Platos» y «Comandas» en un restaurante).
 */
export const etiquetaDeModulo = (clave, terminology) => {
    if (clave === 'products' && terminology?.product) return pluralizar(terminology.product);
    if (clave === 'orders' && terminology?.order) return pluralizar(terminology.order);
    if (clave === 'inventory' && terminology?.inventory) return terminology.inventory;
    return MODULE_CATALOG[clave] ?? clave;
};

/**
 * Módulos estándar de un nicho: los propios del nicho y los comunes. Es la lista COMPLETA de lo que
 * el negocio podría mostrar; el administrador decide cuáles de ellos se habilitan.
 */
export const modulosDisponibles = (nicho) => [
    ...(nicho?.features ?? []).filter((k) => FEATURE_MODULE_LABELS[k]),
    ...Object.keys(COMMON_MODULE_LABELS),
];

/**
 * Módulos que realmente ve un negocio.
 *  · Con lista habilitada por el administrador (`enabled_modules`): solo esos, y solo si existen en su nicho.
 *    Un módulo nuevo no aparece hasta que el administrador lo marque.
 *  · Sin configurar (negocios anteriores): el estándar del nicho menos lo que ya se había ocultado.
 */
export const modulosHabilitados = (store, nicho = nichoDeTienda(store)) => {
    const disponibles = modulosDisponibles(nicho);
    if (Array.isArray(store?.enabled_modules)) {
        return disponibles.filter((k) => store.enabled_modules.includes(k));
    }
    const ocultos = store?.disabled_modules ?? [];
    return disponibles.filter((k) => !ocultos.includes(k));
};
