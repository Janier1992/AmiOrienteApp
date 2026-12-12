// Recibe los eventos de Wompi (transaction.updated). No lleva sesión de usuario: la autenticidad se
// comprueba con el checksum del evento y el secreto de eventos.
//
// Secretos (Supabase → Edge Functions → Secrets): WOMPI_EVENTS_SECRET
// Esta función debe tener DESACTIVADA la verificación de JWT (Wompi no envía token de Supabase).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { eventoEsAutentico, extraerTransaccion } from '../_shared/wompi.js';

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  let evento: Record<string, unknown>;
  try { evento = await req.json(); } catch { return json({ error: 'Cuerpo inválido' }, 400); }

  const autentico = await eventoEsAutentico(evento, Deno.env.get('WOMPI_EVENTS_SECRET'), req.headers.get('x-event-checksum'));
  if (!autentico) return json({ error: 'Firma inválida' }, 401);

  if (evento.event !== 'transaction.updated') return json({ ok: true, ignorado: true });
  const t = extraerTransaccion(evento);
  if (!t?.referencia) return json({ ok: true, ignorado: true });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await admin.rpc('wompi_apply_transaction', {
    p_reference: t.referencia, p_transaction_id: t.id, p_status: t.estado,
    p_amount_cents: t.montoEnCentavos, p_currency: t.moneda, p_method: t.metodo,
  });
  // Un error de la base se devuelve como 500 para que Wompi reintente el evento.
  if (error) { console.error('wompi_apply_transaction falló', error.message); return json({ error: 'Error interno' }, 500); }
  return json({ ok: true, resultado: data });
});
