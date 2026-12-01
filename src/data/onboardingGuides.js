/**
 * Contenido de los recorridos de bienvenida (onboarding).
 *
 * Cada paso apunta a un elemento con el atributo `data-tour="..."` (o a un id).
 * Si el elemento no existe o no se ve en esa pantalla (p. ej. el menú lateral en
 * el celular), el paso se omite solo. Un paso sin `target` se muestra centrado.
 *
 * Mantén cada guía corta (3 a 5 pasos): es una vista rápida, no un manual.
 */
import { GUIDE_IDS } from '@/lib/onboarding';

export const ONBOARDING_GUIDES = {
  [GUIDE_IDS.HOME]: [
    { target: '[data-tour="home-search"]', title: 'Busca lo que necesitas', content: 'Escribe el nombre de un negocio o de un producto y te lo mostramos.', position: 'bottom' },
    { target: '[data-tour="home-categories"]', title: 'Explora por categorías', content: 'Restaurantes, tiendas, farmacias y más servicios del Oriente Antioqueño, a un toque.', position: 'bottom' },
    { target: '[data-tour="home-nearby"]', title: 'Negocios cerca de ti', content: 'Te mostramos los que están más cerca para que tu pedido llegue rápido.', position: 'top' },
    { target: '[data-tour="cart-button"]', title: 'Tu carrito', content: 'Aquí ves lo que agregaste y haces tu pedido. Puedes comprar en varios negocios a la vez.', position: 'bottom' },
    { target: '[data-tour="main-nav"]', title: 'Muévete por la app', content: 'Productos, servicios y turismo están siempre a la mano.', position: 'top' },
    { target: '[data-tour="home-join"]', title: 'Haz parte de AmiOriente', content: 'Regístrate como cliente, negocio o domiciliario cuando quieras.', position: 'top' },
  ],

  [GUIDE_IDS.CUSTOMER]: [
    { target: '[data-tour="customer-nav"]', title: 'Tu menú', content: 'Desde aquí entras a tus pedidos, direcciones, favoritos y datos personales.', position: 'right' },
    { target: '[data-tour="customer-content"]', title: 'Tus pedidos', content: 'Cuando pidas, seguirás aquí el estado del pedido, el mapa y el chat con tu domiciliario.', position: 'top' },
    { target: '[data-tour="customer-home"]', title: 'Vuelve a pedir', content: 'Regresa al inicio para buscar negocios y hacer un nuevo pedido.', position: 'right' },
  ],

  [GUIDE_IDS.STORE]: [
    { target: '[data-tour="store-nav"]', title: 'El menú de tu negocio', content: 'Desde aquí manejas productos, pedidos, equipo y configuración.', position: 'right' },
    { target: '[data-tour="nav-productos"]', title: 'Tus productos', content: 'Agrega productos con foto y precio. Es lo primero que debes hacer para vender.', position: 'right' },
    { target: '[data-tour="nav-pedidos"]', title: 'Tus pedidos', content: 'Aquí llegan los pedidos con aviso y sonido. Acéptalos, prepáralos y despáchalos.', position: 'right' },
    { target: '#dashboard-stats-cards', title: 'Tus números', content: 'Ventas, pedidos y productos de un vistazo.', position: 'bottom' },
    { target: '[data-tour="nav-configuracion"]', title: 'Configura tu negocio', content: 'Ajusta horarios, logo y datos. Complétalo antes de recibir tu primer pedido.', position: 'right' },
  ],

  [GUIDE_IDS.DELIVERY]: [
    { target: '[data-tour="delivery-connect"]', title: 'Conéctate para trabajar', content: 'Para recibir pedidos debes estar «Conectado». Lo haces desde el menú lateral.', position: 'right' },
    { target: '#tab-trigger-disponibles', title: 'Pedidos disponibles', content: 'Aquí aparecen los pedidos nuevos. Toca uno para ver el detalle y aceptarlo.', position: 'bottom' },
    { target: '#tab-trigger-curso', title: 'Tu entrega en curso', content: 'Mira el mapa, llama o escribe al cliente y marca el pedido como entregado.', position: 'bottom' },
    { target: '#tab-trigger-ganancias', title: 'Tus ganancias', content: 'Consulta cuánto has ganado por tus entregas.', position: 'bottom' },
  ],
};

/** Mensaje de la ventana de bienvenida de cada guía. */
export const GUIDE_WELCOME = {
  [GUIDE_IDS.HOME]: { title: '¡Bienvenido a AmiOriente!', message: 'Pide a los negocios de tu región. Te mostramos cómo en menos de un minuto.', action: 'Ver recorrido' },
  [GUIDE_IDS.CUSTOMER]: { title: '¡Tu cuenta está lista!', message: 'Conoce tu panel para seguir tus pedidos y guardar tus direcciones.', action: 'Ver recorrido' },
  [GUIDE_IDS.STORE]: { title: '¡Tu negocio ya está en AmiOriente!', message: 'Te mostramos lo básico de tu panel para que empieces a vender.', action: 'Ver recorrido' },
  [GUIDE_IDS.DELIVERY]: { title: '¡Bienvenido, domiciliario!', message: 'Aprende a recibir pedidos y a registrar tus entregas.', action: 'Ver recorrido' },
};

/** Elemento que debe verse antes de lanzar la guía (si no aparece, no se muestra). */
export const GUIDE_ANCHOR = {
  [GUIDE_IDS.HOME]: '[data-tour="home-search"]',
  [GUIDE_IDS.CUSTOMER]: '[data-tour="customer-content"]',
  [GUIDE_IDS.STORE]: '[data-tour="store-content"]',
  [GUIDE_IDS.DELIVERY]: '#tab-trigger-disponibles',
};
