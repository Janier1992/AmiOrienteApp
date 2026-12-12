# Avisos con la pantalla apagada (push) y foto de entrega

Migración: `database_updates/20261027_delivery_proof_and_push.sql` · Función: `supabase/functions/send-push/`.

## Qué hace
- **Mensajes del chat:** cuando el cliente o el domiciliario escriben, el otro recibe una notificación en el teléfono aunque la app esté cerrada y la pantalla apagada (suena, vibra y se queda en pantalla hasta tocarla).
- **Pedido nuevo para domiciliarios:** cuando el negocio marca «Listo para recogida», los domiciliarios que activaron los avisos reciben la notificación.
- **Foto de entrega:** al tocar «Completar», el domiciliario puede tomar una foto (opcional). Se guarda en un bucket **privado** (`delivery-proofs`) y solo la ven el propio domiciliario y el administrador. El cliente y el negocio no la ven.

## Cómo funciona (resumen técnico)
1. Cada persona toca «Activar avisos con pantalla apagada» (menú del cliente y del domiciliario). El navegador pide permiso y la app guarda el dispositivo con `save_push_subscription`.
2. Al enviar un mensaje o marcar un pedido listo, la app llama a la función `send-push`. La función valida con la clave de servicio quién llama, que el hecho sea real y reciente (2 min el chat, 5 min el pedido listo) y envía el aviso con Web Push (VAPID).
3. Los dispositivos dados de baja (HTTP 404/410) se borran solos. Al cerrar sesión, el dispositivo se desvincula.
4. Si la función no está desplegada o falla, **nada se rompe**: el mensaje o el cambio de estado ya quedó guardado; solo no llega el aviso.

## Puesta en marcha (una sola vez, en este orden)
1. **Copia de seguridad** y ejecutar `20261027_delivery_proof_and_push.sql` en Supabase → SQL Editor; el verificador `03_verificar_migraciones.sql` debe dar 22 filas `true`.
2. **Claves VAPID** (par público/privado). La pública es de uso abierto; la privada es un secreto.
3. **Secretos de la función** (Supabase → Edge Functions → Secrets): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (por ejemplo `https://ami-oriente-app.vercel.app`).
4. **Desplegar la función** `send-push` (Supabase → Edge Functions → Deploy a new function → pegar `index.ts` y `logic.js`; dejar activada la verificación de JWT).
5. **Vercel:** variable `VITE_VAPID_PUBLIC_KEY` con la clave pública y volver a desplegar (Redeploy).
6. **Prueba:** cliente y domiciliario activan los avisos, bloquean la pantalla y se escriben por el chat.

## Límites conocidos
- **iPhone:** solo funciona con iOS 16.4 o superior y con la app agregada a la pantalla de inicio (Safari → Compartir → «Agregar a pantalla de inicio») y abierta desde ese ícono.
- **Android:** funciona con Chrome (navegador o app instalada). Algunos fabricantes (ahorro de batería agresivo) pueden retrasar los avisos si la app está restringida.
- Los avisos a domiciliarios van a **todos** los que los activaron (aún no se filtra por zona ni por «conectado»).
- La foto de entrega se publica en el chat del pedido (la ven el cliente y el domiciliario; migración 20261031). El administrador la ve dentro de un reporte de conversación; no hay una pantalla propia para listarlas: se consultan en Supabase → Storage → `delivery-proofs` o con `select order_id, proof_path, proof_taken_at from deliveries where proof_path is not null order by proof_taken_at desc;`.
