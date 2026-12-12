// Crea el pago en línea de un pedido y devuelve la URL firmada del checkout de Wompi.
// Seguridad: exige sesión; el MONTO sale del pedido en la base (nunca del navegador); la firma de
// integridad usa un secreto que solo vive aquí.
//
// Secretos (Supabase → Edge Functions → Secrets): WOMPI_PUBLIC_KEY, WOMPI_INTEGRITY_SECRET, APP_URL
import { createClient } from 'npm:@supabase/supabase-js@2';
import { crearReferencia, firmaDeIntegridad, urlDelCheckout } from '../_shared/wompi.js';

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
  const secretoIntegridad = Deno.env.get('WOMPI_INTEGRITY_SECRET');
  const urlApp = (Deno.env.get('APP_URL') ?? '').replace(/\/+$/, '');
  if (!llavePublica || !secretoIntegridad || !urlApp) return json({ error: 'El pago en línea no está configurado.' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!;
  const usuarioCliente = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await usuarioCliente.auth.getUser();
  if (!user) return json({ error: 'Debes iniciar sesión.' }, 401);

  let entrada: { order_id?: string };
  try { entrada = await req.json(); } catch { return json({ error: 'Solicitud inválida.' }, 400); }
  const idPedido = entrada.order_id;
  if (!idPedido || typeof idPedido !== 'string') return json({ error: 'Falta el pedido.' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const referencia = crearReferencia(idPedido);
  // La base valida que el pedido sea de este cliente y esté esperando pago, y calcula el monto.
  const { data: centavos, error } = await admin.rpc('wompi_register_payment', {
    p_order_id: idPedido, p_reference: referencia, p_customer_id: user.id,
  });
  if (error) return json({ error: error.message }, 400);

  const firma = await firmaDeIntegridad({ referencia, montoEnCentavos: centavos, secreto: secretoIntegridad });
  const urlRetorno = `${urlApp}/pago-resultado.html?order_id=${encodeURIComponent(idPedido)}`;
  return json({
    url: urlDelCheckout({ llavePublica, referencia, montoEnCentavos: centavos, firma, urlRetorno }),
    reference: referencia,
  });
});
