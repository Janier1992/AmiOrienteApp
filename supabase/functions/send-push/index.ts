// Envía avisos push (pantalla apagada) a los dispositivos que los activaron.
// La app la llama justo después de un hecho: un mensaje de chat o un pedido «Listo para recogida».
// Todo se valida aquí con la clave de servicio: quién llama, que el hecho sea real y reciente.
//
// Secretos necesarios (Supabase → Edge Functions → Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (p. ej. https://ami-oriente-app.vercel.app)
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY ya los entrega Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { avisoDeChat, avisoPedidoListo, destinatarioDelChat, esReciente } from './logic.js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const usuarioCliente = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await usuarioCliente.auth.getUser();
  if (!user) return json({ error: 'Debes iniciar sesión' }, 401);

  let entrada: { kind?: string; order_id?: string };
  try { entrada = await req.json(); } catch { return json({ error: 'Solicitud inválida' }, 400); }
  const { kind, order_id: idPedido } = entrada;
  if (!idPedido || typeof idPedido !== 'string') return json({ error: 'Falta el pedido' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const publica = Deno.env.get('VAPID_PUBLIC_KEY');
  const privada = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!publica || !privada) return json({ error: 'Avisos push sin configurar' }, 503);
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'https://ami-oriente-app.vercel.app', publica, privada);

  const { data: pedido } = await admin.from('orders')
    .select('id, customer_id, store_id, status, updated_at, delivery_fee').eq('id', idPedido).maybeSingle();
  if (!pedido) return json({ error: 'Pedido no encontrado' }, 404);

  let userIds: string[] = [];
  let aviso: { title: string; body: string; tag: string; url?: string } | null = null;
  let destino = '/#/';

  if (kind === 'chat_message') {
    const { data: entrega } = await admin.from('deliveries').select('delivery_person_id').eq('order_id', idPedido).maybeSingle();
    const dest = destinatarioDelChat(user.id, pedido, entrega);
    if (!dest) return json({ error: 'No participas en este pedido' }, 403);
    const { data: ultimo } = await admin.from('order_messages').select('body, created_at')
      .eq('order_id', idPedido).eq('sender_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!ultimo || !esReciente(ultimo.created_at)) return json({ enviados: 0, motivo: 'sin mensaje reciente' });
    aviso = avisoDeChat(dest.deQuien, ultimo.body, idPedido);
    userIds = [dest.userId];
    destino = dest.url;
  } else if (kind === 'order_ready') {
    const { data: tienda } = await admin.from('stores').select('name, owner_id').eq('id', pedido.store_id).maybeSingle();
    const { data: miembro } = await admin.from('store_members').select('user_id')
      .eq('store_id', pedido.store_id).eq('user_id', user.id).maybeSingle();
    if (!tienda || (tienda.owner_id !== user.id && !miembro)) return json({ error: 'No administras este negocio' }, 403);
    if (pedido.status !== 'Listo para recogida' || !esReciente(pedido.updated_at, Date.now(), 300)) {
      return json({ enviados: 0, motivo: 'el pedido no acaba de quedar listo' });
    }
    const { data: domis } = await admin.from('profiles').select('id').eq('role', 'domiciliario');
    userIds = (domis ?? []).map((d: { id: string }) => d.id);
    aviso = avisoPedidoListo(tienda.name, pedido.delivery_fee, idPedido);
    destino = aviso.url!;
  } else {
    return json({ error: 'Tipo de aviso desconocido' }, 400);
  }

  if (userIds.length === 0) return json({ enviados: 0 });
  const { data: suscripciones } = await admin.from('push_subscriptions')
    .select('id, endpoint, p256dh, auth').in('user_id', userIds);

  const carga = JSON.stringify({ title: aviso.title, body: aviso.body, tag: aviso.tag, url: destino });
  let enviados = 0;
  await Promise.all((suscripciones ?? []).map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { TTL: 600, urgency: 'high' });
      enviados += 1;
    } catch (e) {
      const codigo = (e as { statusCode?: number }).statusCode;
      if (codigo === 404 || codigo === 410) await admin.from('push_subscriptions').delete().eq('id', s.id); // dispositivo dado de baja
      else console.error('push falló', codigo);
    }
  }));
  return json({ enviados });
});
