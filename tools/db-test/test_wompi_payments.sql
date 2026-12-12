-- Pago en línea con Wompi (migración 20261030). Solo base "después".
\set cu  '00000000-0000-0000-0000-00000000d001'
\set cu2 '00000000-0000-0000-0000-00000000d002'
\set own '00000000-0000-0000-0000-0000000000b1'
\set adm '00000000-0000-0000-0000-0000000000a1'
\set drv '00000000-0000-0000-0000-00000000d003'
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cu',  'wp-c1@t.co', '{"role":"cliente"}'),
 (:'cu2', 'wp-c2@t.co', '{"role":"cliente"}'),
 (:'drv', 'wp-d@t.co',  '{"role":"domiciliario","full_name":"Domi W"}');
SELECT id AS sw FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO public.products(id, store_id, name, price, stock) VALUES
 ('00000000-0000-0000-0000-00000000d101', :'sw', 'Plato W', 10000, 10);

-- ===== permisos de las funciones del servidor =====
SELECT test.assert('PAGO las funciones de pago solo las ejecuta service_role',
  has_function_privilege('service_role', 'public.wompi_apply_transaction(text,text,text,bigint,text,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.wompi_register_payment(uuid,text,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wompi_apply_transaction(text,text,text,bigint,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.wompi_register_payment(uuid,text,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.wompi_apply_transaction(text,text,text,bigint,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.cancel_stale_unpaid_orders()', 'EXECUTE'));
SELECT test.assert('PAGO la tabla order_payments no se escribe desde la API',
  NOT has_table_privilege('authenticated', 'public.order_payments', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.order_payments', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.order_payments', 'SELECT'));

-- ===== crear el pedido en línea =====
SELECT test.run('PAGO el cliente crea un pedido con pago en línea', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"00000000-0000-0000-0000-00000000d101","quantity":2}]'::jsonb, 'Calle 1 # 2-3', 'wompi', NULL, NULL, NULL, 6.17, -75.34, 'w-1') $q$, :'sw'), false);
SELECT id AS ow FROM public.orders WHERE customer_id = :'cu' AND client_key = 'w-1' \gset
SELECT test.assert('PAGO nace «Esperando pago», con total del servidor y reserva el stock',
  (SELECT status = 'Esperando pago' AND payment_method = 'wompi' AND total = 26000 FROM public.orders WHERE id = :'ow')
  AND (SELECT stock FROM public.products WHERE id = '00000000-0000-0000-0000-00000000d101') = 8);
SELECT test.run('PAGO un método desconocido sigue rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"00000000-0000-0000-0000-00000000d101","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'bitcoin') $q$, :'sw'), true);

-- ===== quién ve el pedido sin pagar =====
SELECT test.assert('PAGO solo el cliente dueño lo ve; el negocio, otro cliente y el domiciliario no',
  test.rows_as('authenticated', :'cu',  format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'ow')) = 1
  AND test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'ow')) = 0
  AND test.rows_as('authenticated', :'cu2', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'ow')) = 0
  AND test.rows_as('authenticated', :'drv', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'ow')) = 0);
SELECT test.assert('PAGO el negocio tampoco ve sus productos (order_items) mientras no se pague',
  test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM public.order_items WHERE order_id = %L $q$, :'ow')) = 0);
SELECT test.run('PAGO el negocio no puede mover un pedido sin pagar', 'authenticated', :'own',
  format($q$ SELECT public.set_order_status(%L, 'Confirmado', NULL) $q$, :'ow'), true);

-- ===== registrar el intento de pago =====
SELECT test.run('PAGO un cliente no registra pago de un pedido ajeno', 'service_role', NULL,
  format($q$ SELECT public.wompi_register_payment(%L, 'AMIO-REF-OTRO-001', %L) $q$, :'ow', :'cu2'), true);
SELECT test.run('PAGO se registra el intento del dueño', 'service_role', NULL,
  format($q$ SELECT public.wompi_register_payment(%L, 'AMIO-REF-0001', %L) $q$, :'ow', :'cu'), false);
SELECT test.assert('PAGO el monto registrado sale del total del pedido (26000 COP = 2600000 centavos)',
  (SELECT amount_in_cents = 2600000 AND currency = 'COP' AND status = 'PENDING' FROM public.order_payments WHERE reference = 'AMIO-REF-0001'));
SELECT test.assert('PAGO el cliente ve su pago; otro cliente no',
  test.rows_as('authenticated', :'cu',  $q$ SELECT 1 FROM public.order_payments WHERE reference = 'AMIO-REF-0001' $q$) = 1
  AND test.rows_as('authenticated', :'cu2', $q$ SELECT 1 FROM public.order_payments WHERE reference = 'AMIO-REF-0001' $q$) = 0);

-- ===== resultados de Wompi =====
SELECT test.assert('PAGO una referencia desconocida se ignora', public.wompi_apply_transaction('NO-EXISTE-1', 'tx0', 'APPROVED', 2600000, 'COP') = 'UNKNOWN');
SELECT public.wompi_apply_transaction('AMIO-REF-0001', 'tx1', 'APPROVED', 100, 'COP') AS r_monto \gset
SELECT test.assert('PAGO un monto distinto NO aprueba el pedido', :'r_monto' = 'MISMATCH'
  AND (SELECT status FROM public.orders WHERE id = :'ow') = 'Esperando pago');
SELECT public.wompi_apply_transaction('AMIO-REF-0001', 'tx1', 'APPROVED', 2600000, 'USD') AS r_moneda \gset
SELECT test.assert('PAGO una moneda distinta NO aprueba el pedido', :'r_moneda' = 'MISMATCH'
  AND (SELECT status FROM public.orders WHERE id = :'ow') = 'Esperando pago');
-- tras un monto distinto el intento quedó en ERROR: se registra uno nuevo para el reintento
SELECT test.run('PAGO nuevo intento (referencia nueva)', 'service_role', NULL,
  format($q$ SELECT public.wompi_register_payment(%L, 'AMIO-REF-0002', %L) $q$, :'ow', :'cu'), false);
SELECT public.wompi_apply_transaction('AMIO-REF-0002', 'tx2', 'DECLINED', 2600000, 'COP', 'CARD') AS r_dec \gset
SELECT test.assert('PAGO un pago rechazado no cancela el pedido (puede reintentar)', :'r_dec' = 'DECLINED'
  AND (SELECT status FROM public.orders WHERE id = :'ow') = 'Esperando pago');
SELECT test.run('PAGO tercer intento', 'service_role', NULL,
  format($q$ SELECT public.wompi_register_payment(%L, 'AMIO-REF-0003', %L) $q$, :'ow', :'cu'), false);
SELECT public.wompi_apply_transaction('AMIO-REF-0003', 'tx3', 'PENDING', 2600000, 'COP') AS r_pen \gset
SELECT test.assert('PAGO un pago pendiente no cambia nada', :'r_pen' = 'PENDING'
  AND (SELECT status FROM public.orders WHERE id = :'ow') = 'Esperando pago');
SELECT public.wompi_apply_transaction('AMIO-REF-0003', 'tx3', 'APPROVED', 2600000, 'COP', 'NEQUI') AS r_ok \gset
SELECT test.assert('PAGO aprobado: el pedido pasa a «Pendiente» y queda la hora de pago',
  :'r_ok' = 'APPROVED'
  AND (SELECT status = 'Pendiente' AND paid_at IS NOT NULL FROM public.orders WHERE id = :'ow')
  AND (SELECT status = 'APPROVED' AND provider_transaction_id = 'tx3' AND payment_method_type = 'NEQUI' AND NOT needs_refund FROM public.order_payments WHERE reference = 'AMIO-REF-0003'));
SELECT public.wompi_apply_transaction('AMIO-REF-0003', 'tx3', 'APPROVED', 2600000, 'COP', 'NEQUI') AS r_rep \gset
SELECT test.assert('PAGO evento repetido: sigue aprobado y no cambia (idempotente)',
  :'r_rep' = 'APPROVED'
  AND (SELECT count(*) FROM public.order_status_history WHERE order_id = :'ow' AND to_status = 'Pendiente') = 1);
SELECT test.assert('PAGO ahora el negocio sí ve el pedido (y sus productos)',
  test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'ow')) = 1
  AND test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM public.order_items WHERE order_id = %L $q$, :'ow')) = 1);
SELECT test.run('PAGO el negocio ya puede confirmarlo', 'authenticated', :'own',
  format($q$ SELECT public.set_order_status(%L, 'Confirmado', NULL) $q$, :'ow'), false);

-- ===== el cliente cancela mientras espera el pago =====
SELECT test.run('PAGO segundo pedido en línea', 'authenticated', :'cu2',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"00000000-0000-0000-0000-00000000d101","quantity":3}]'::jsonb, 'Calle 9 # 8-7', 'wompi', NULL, NULL, NULL, NULL, NULL, 'w-2') $q$, :'sw'), false);
SELECT id AS o2 FROM public.orders WHERE customer_id = :'cu2' AND client_key = 'w-2' \gset
SELECT test.assert('PAGO el stock bajó por el segundo pedido (8 → 5)', (SELECT stock FROM public.products WHERE id = '00000000-0000-0000-0000-00000000d101') = 5);
SELECT test.run('PAGO el cliente cancela su pedido sin pagar', 'authenticated', :'cu2',
  format($q$ SELECT public.cancel_order(%L, 'Me arrepentí') $q$, :'o2'), false);
SELECT test.assert('PAGO queda cancelado y el stock vuelve (5 → 8)',
  (SELECT status FROM public.orders WHERE id = :'o2') = 'Cancelado'
  AND (SELECT stock FROM public.products WHERE id = '00000000-0000-0000-0000-00000000d101') = 8);

-- ===== pago que llega tarde (pedido ya cancelado) =====
SELECT test.run('PAGO registra intento del pedido que se cancelará', 'authenticated', :'cu2',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"00000000-0000-0000-0000-00000000d101","quantity":1}]'::jsonb, 'Calle 9 # 8-7', 'wompi', NULL, NULL, NULL, NULL, NULL, 'w-3') $q$, :'sw'), false);
SELECT id AS o3 FROM public.orders WHERE customer_id = :'cu2' AND client_key = 'w-3' \gset
SELECT public.wompi_register_payment(:'o3', 'AMIO-REF-0009', :'cu2') AS _x;
-- el pedido es viejo y nadie pagó: lo cancela la tarea programada y repone el stock
UPDATE public.orders SET created_at = now() - interval '45 minutes' WHERE id = :'o3';
SELECT public.cancel_stale_unpaid_orders() AS n_stale \gset
SELECT test.assert('PAGO la tarea programada cancela lo no pagado tras 30 min y repone stock',
  :n_stale = 1
  AND (SELECT status FROM public.orders WHERE id = :'o3') = 'Cancelado'
  AND (SELECT stock FROM public.products WHERE id = '00000000-0000-0000-0000-00000000d101') = 8);
SELECT public.wompi_apply_transaction('AMIO-REF-0009', 'tx9', 'APPROVED', 1600000, 'COP', 'CARD') AS r_tarde \gset
SELECT test.assert('PAGO un pago aprobado DESPUÉS de cancelar queda marcado para devolver el dinero',
  :'r_tarde' = 'APPROVED'
  AND (SELECT needs_refund FROM public.order_payments WHERE reference = 'AMIO-REF-0009')
  AND (SELECT status FROM public.orders WHERE id = :'o3') = 'Cancelado');
SELECT public.cancel_stale_unpaid_orders() AS n_stale2 \gset
SELECT test.assert('PAGO un pedido ya pagado no lo toca la tarea programada', :n_stale2 = 0
  AND (SELECT status FROM public.orders WHERE id = :'ow') <> 'Cancelado');
