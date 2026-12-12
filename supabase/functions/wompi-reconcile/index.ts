// Confirma el resultado de un pago cuando el cliente vuelve de Wompi, sin esperar al webhook:
// consulta a Wompi directamente y aplica el mismo resultado que aplicaría el webhook.
//
// Secretos: WOMPI_PUBLIC_KEY (para elegir sandbox o producción).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { extraerTransaccion, urlBaseApi } from '../_shared/wompi.js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  const llavePublica = Deno.env.get('WOMPI_PUBLIC_KEY');
  if (!llavePublica) return json({ error: 'El pago en línea no está configurado.' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!;
  const usuarioCliente = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await usuarioCliente.auth.getUser();
  if (!user) return json({ error: 'Debes iniciar sesión.' }, 401);

  let entrada: { order_id?: string; transaction_id?: string };
  try { entrada = await req.json(); } catch { return json({ error: 'Solicitud inválida.' }, 400); }
  const idPedido = entrada.order_id;
  if (!idPedido || typeof idPedido !== 'string') return json({ error: 'Falta el pedido.' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: pedido } = await admin.from('orders').select('id, customer_id').eq('id', idPedido).maybeSingle();
  if (!pedido || pedido.customer_id !== user.id) return json({ error: 'Pedido no encontrado.' }, 404);

  const base = urlBaseApi(llavePublica);
  const consultar = async (ruta: string) => {
    try {
      const r = await fetch(`${base}${ruta}`);
      return r.ok ? await r.json() : null;
    } catch { return null; }
  };
  const aplicar = async (respuesta: unknown) => {
    const t = extraerTransaccion(respuesta);
    if (!t?.referencia) return;
    await admin.rpc('wompi_apply_transaction', {
      p_reference: t.referencia, p_transaction_id: t.id, p_status: t.estado,
      p_amount_cents: t.montoEnCentavos, p_currency: t.moneda, p_method: t.metodo,
    });
  };

  if (entrada.transaction_id && /^[A-Za-z0-9_-]{4,80}$/.test(entrada.transaction_id)) {
    await aplicar(await consultar(`/transactions/${entrada.transaction_id}`));
  }
  // También se consultan los intentos pendientes de este pedido por su referencia.
  const { data: pendientes } = await admin.from('order_payments').select('reference')
    .eq('order_id', idPedido).eq('status', 'PENDING');
  for (const p of pendientes ?? []) {
    const r = await consultar(`/transactions?reference=${encodeURIComponent(p.reference)}`);
    const primera = Array.isArray(r?.data) ? r.data[0] : null;
    if (primera) await aplicar({ data: primera });
  }

  const { data: despues } = await admin.from('orders').select('status').eq('id', idPedido).maybeSingle();
  const { data: pagos } = await admin.from('order_payments').select('status').eq('order_id', idPedido)
    .order('created_at', { ascending: false }).limit(1);
  return json({ order_status: despues?.status ?? null, payment_status: pagos?.[0]?.status ?? null });
});
