# Pagos en línea con Wompi

Migración: `database_updates/20261030_wompi_payments.sql` · Funciones: `supabase/functions/wompi-create-checkout`,
`wompi-webhook`, `wompi-reconcile` (lógica compartida en `supabase/functions/_shared/wompi.js`).

## Qué ve cada persona
- **Cliente:** en el pago elige «Efectivo al recibir» o «Pago en línea (Wompi)». Con el pago en línea va a la página segura de
  Wompi (tarjeta, PSE, Nequi…) y vuelve a AmiOriente. Los datos de la tarjeta **nunca** pasan por AmiOriente.
  El pago en línea se ofrece al comprar de **un solo negocio** a la vez (con varios negocios solo efectivo).
- **Negocio:** el pedido pagado en línea le aparece **solo cuando Wompi aprueba el pago**, marcado «Pagado en línea».
- **Domiciliario:** ve «Ya está pagado: no cobres» en esos pedidos (en los de efectivo ve «Cobrar en efectivo»).

## Cómo funciona
1. El pedido nace en `Esperando pago` (reserva el stock; el negocio no lo ve). La función `wompi-create-checkout` registra
   un intento (referencia única, **monto calculado en la base**) y devuelve la URL firmada del checkout.
2. Wompi cobra y avisa de dos maneras: el **webhook** (`wompi-webhook`) y, cuando el cliente vuelve, `wompi-reconcile`
   (consulta a Wompi directamente). Las dos aplican el resultado con `wompi_apply_transaction`, que es idempotente.
3. Aprobado → el pedido pasa a `Pendiente` y el negocio recibe su aviso. Rechazado → el cliente puede reintentar.
   Sin pago en 30 minutos → se cancela solo y se repone el stock.

## Seguridad
- El monto nunca lo manda el navegador: sale del pedido en la base; si Wompi informa otro monto o moneda, **no se aprueba**.
- El webhook se acepta solo si el **checksum** coincide con el secreto de eventos; lo demás se rechaza (401).
- Los secretos solo existen en Supabase (Edge Functions → Secrets). No están en el repositorio ni en Vercel.
- Un pago aprobado que llega cuando el pedido ya estaba cancelado queda marcado `needs_refund` para devolver el dinero.

## Puesta en marcha (en este orden)
1. **Copia de seguridad** y ejecutar `20261030_wompi_payments.sql` en Supabase → SQL Editor. Verificador `03`: 25 filas `true`.
2. **Secretos** (Supabase → Edge Functions → Secrets), los cuatro:
   | Nombre | Qué es | Dónde se obtiene en Wompi |
   |---|---|---|
   | `WOMPI_PUBLIC_KEY` | Llave pública (`pub_prod_…` en producción, `pub_test_…` en pruebas) | Panel de Wompi → Desarrolladores → Llaves |
   | `WOMPI_INTEGRITY_SECRET` | Secreto de integridad | Mismo lugar («Secreto de integridad») |
   | `WOMPI_EVENTS_SECRET` | Secreto de eventos | Mismo lugar («Secreto de eventos») |
   | `APP_URL` | `https://ami-oriente-app.vercel.app` (sin barra final) | — |
3. **Desplegar las 3 funciones** (Edge Functions → Deploy a new function): `wompi-create-checkout`, `wompi-webhook` y
   `wompi-reconcile`, cada una con su `index.ts` **y** la carpeta compartida `_shared/wompi.js`. En las tres, dejar
   **desactivada** «Verify JWT with legacy secret» (la sesión se valida dentro del código; Wompi no envía token).
4. **Registrar el webhook** en el panel de Wompi → Desarrolladores → «URL de eventos»:
   `https://<REFERENCIA-DEL-PROYECTO>.supabase.co/functions/v1/wompi-webhook` (la referencia del proyecto está en la URL de Supabase).
   Wompi permite una URL por ambiente (pruebas y producción).
5. **Fusionar el PR** de esta integración (Vercel despliega la pantalla de pago).

## Prueba recomendada (con dinero real si se usan llaves de producción)
1. Compra pequeña con pago en línea (el mínimo que acepte Wompi) y pago aprobado: el negocio recibe el pedido «Pagado en línea».
2. Pedido cuyo pago se rechaza o se abandona: no aparece al negocio; el pedido se cancela solo a los 30 minutos y el stock vuelve.
3. **Reembolso**: se hace desde el panel de Wompi (la transacción aprobada → «Reembolsar»). Para ver pagos que lo necesitan:
   ```sql
   select o.id, p.reference, p.amount_in_cents / 100 as pesos, p.provider_transaction_id, p.note
   from public.order_payments p join public.orders o on o.id = p.order_id
   where p.needs_refund;
   ```

## Qué NO cubre todavía
- El dinero cae en la cuenta de Wompi de Synflow: la liquidación a cada negocio y la comisión siguen siendo manuales.
- Facturación electrónica y contabilidad del pago en línea.
- Pago en línea con carritos de varios negocios (se compra de a un negocio).
