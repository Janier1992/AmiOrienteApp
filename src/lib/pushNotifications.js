/**
 * Avisos push (notificaciones con la pantalla apagada).
 *
 * El teléfono recibe el aviso aunque la app esté cerrada: el navegador entrega el mensaje al
 * service worker (public/push-sw.js), que lo muestra. Requiere la clave pública VAPID
 * (`VITE_VAPID_PUBLIC_KEY`) y la función `send-push` desplegada en Supabase.
 */
import { supabase } from '@/lib/customSupabaseClient';

const CLAVE_PUBLICA = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

/** Convierte la clave pública VAPID (base64 url) al formato que pide el navegador. */
export const claveAUint8 = (base64) => {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const crudo = atob((base64 + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...crudo].map((c) => c.charCodeAt(0)));
};

export const hayClaveConfigurada = () => CLAVE_PUBLICA.length > 0;

/** 'activos' | 'desactivados' | 'bloqueados' | 'no-soportado' | 'sin-configurar' */
export const estadoDeAvisos = async () => {
  if (!hayClaveConfigurada()) return 'sin-configurar';
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') {
    return 'no-soportado';
  }
  if (Notification.permission === 'denied') return 'bloqueados';
  try {
    const registro = await navigator.serviceWorker.ready;
    const suscripcion = await registro.pushManager.getSubscription();
    return suscripcion && Notification.permission === 'granted' ? 'activos' : 'desactivados';
  } catch {
    return 'desactivados';
  }
};

/** Pide permiso, suscribe este dispositivo y lo registra en la base. Lanza un Error con mensaje claro. */
export const activarAvisos = async () => {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('Para recibir avisos debes permitir las notificaciones de AmiOriente.');
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = (await registro.pushManager.getSubscription())
    || (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveAUint8(CLAVE_PUBLICA) }));
  const { endpoint, keys } = suscripcion.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_user_agent: navigator.userAgent,
  });
  if (error) throw new Error('No se pudo activar los avisos. Intenta de nuevo.');
};

export const desactivarAvisos = async () => {
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = await registro.pushManager.getSubscription();
  if (!suscripcion) return;
  const { endpoint } = suscripcion;
  await suscripcion.unsubscribe();
  await supabase.rpc('delete_push_subscription', { p_endpoint: endpoint });
};

/** Quita este dispositivo al cerrar sesión (otra persona podría usar el mismo teléfono). */
export const olvidarDispositivo = async () => {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const registro = await navigator.serviceWorker.getRegistration();
    const suscripcion = await registro?.pushManager?.getSubscription();
    if (suscripcion) await supabase.rpc('delete_push_subscription', { p_endpoint: suscripcion.endpoint });
  } catch { /* sin conexión o sin soporte: no impide cerrar sesión */ }
};

/**
 * Pide al servidor que envíe un aviso. Es «lo mejor posible»: si falla, el mensaje o el cambio
 * de estado que lo originó ya quedó guardado y nada se interrumpe.
 * @param {'chat_message'|'order_ready'} tipo
 */
export const solicitarAviso = async (tipo, idPedido) => {
  if (!hayClaveConfigurada()) return;
  try {
    await supabase.functions.invoke('send-push', { body: { kind: tipo, order_id: idPedido } });
  } catch { /* el aviso es opcional */ }
};
