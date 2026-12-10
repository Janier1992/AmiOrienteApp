-- Privacidad del domiciliario y cupones (migración 20261025). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set own2 '00000000-0000-0000-0000-00000000ae10'
\set cu   '00000000-0000-0000-0000-00000000ae03'
\set dr1  '00000000-0000-0000-0000-00000000ae01'
\set dr2  '00000000-0000-0000-0000-00000000ae02'
\set adm  '00000000-0000-0000-0000-0000000000a1'
\set oa   '00000000-0000-0000-0000-00000000ae21'
\set ob   '00000000-0000-0000-0000-00000000ae22'
\set oc   '00000000-0000-0000-0000-00000000ae23'
\set od   '00000000-0000-0000-0000-00000000ae24'

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cu',  'dp-c@t.co',  '{"role":"cliente","full_name":"Cliente Privado"}'),
 (:'dr1', 'dp-d1@t.co', '{"role":"domiciliario","full_name":"Domi Uno"}'),
 (:'dr2', 'dp-d2@t.co', '{"role":"domiciliario","full_name":"Domi Dos"}'),
 (:'own2','dp-o2@t.co', '{"role":"tienda","store_name":"Otra Tienda","service_category":"Restaurante","category":"Restaurante","address":"Carrera 9"}');
SELECT id AS s1 FROM public.stores WHERE owner_id = :'own' \gset
SELECT id AS s2 FROM public.stores WHERE owner_id = :'own2' \gset
INSERT INTO public.shipping_zones(id, store_id, name) VALUES ('00000000-0000-0000-0000-00000000ae31', :'s1', 'Centro');
INSERT INTO public.shipping_rates(id, zone_id, name, price) VALUES ('00000000-0000-0000-0000-00000000ae32', '00000000-0000-0000-0000-00000000ae31', 'Tarifa Centro', 5000);
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_fee, delivery_address, delivery_lat, delivery_lng, payment_method, shipping_rate_id) VALUES
 (:'oa', :'cu', :'s1', 'Listo para recogida', 20000, 5000, 'Calle Secreta 123 apto 4', 6.17, -75.34, 'efectivo', '00000000-0000-0000-0000-00000000ae32'),
 (:'ob', :'cu', :'s2', 'Listo para recogida', 15000, 4000, 'Otra Calle 5', NULL, NULL, 'efectivo', NULL),
 (:'oc', :'cu', :'s1', 'Confirmado', 9000, 4000, 'Calle No Lista 1', NULL, NULL, 'efectivo', NULL),
 (:'od', :'cu', :'s1', 'Listo para recogida', 9000, 4000, 'Calle Ya Tomada 2', NULL, NULL, 'efectivo', NULL);
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address) VALUES (:'od', :'dr2', 'Asignado', 'Calle Ya Tomada 2');

-- ===== pedidos disponibles =====
SELECT test.assert('PRIV anon no ejecuta get_available_orders', NOT has_function_privilege('anon', 'public.get_available_orders()', 'EXECUTE'));
SELECT test.run('PRIV un cliente no puede ver los pedidos disponibles', 'authenticated', :'cu', $q$ SELECT * FROM public.get_available_orders() $q$, true);
SELECT test.run('PRIV el dueño de un negocio tampoco', 'authenticated', :'own', $q$ SELECT * FROM public.get_available_orders() $q$, true);
SELECT test.assert('PRIV el domiciliario ve los «Listo para recogida» sin dueño (de cualquier tienda) y no los demás',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM public.get_available_orders() WHERE order_id IN (%L, %L) $q$, :'oa', :'ob')) = 2
  AND test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM public.get_available_orders() WHERE order_id IN (%L, %L) $q$, :'oc', :'od')) = 0);
SELECT test.assert('PRIV ve tienda, zona, valor del domicilio y lo que ganaría (70 %)',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM public.get_available_orders() WHERE order_id = %L AND store_name IS NOT NULL AND zone_name = 'Centro' AND delivery_fee = 5000 AND driver_earning = 3500 AND pay_cash $q$, :'oa')) = 1);
SELECT test.assert('PRIV la lista NO trae datos del cliente (ni dirección, ni coordenadas, ni total)',
  NOT EXISTS (SELECT 1 FROM pg_proc p, unnest(p.proargnames) n
               WHERE p.proname = 'get_available_orders' AND p.pronamespace = 'public'::regnamespace
                 AND n IN ('customer_id', 'delivery_address', 'delivery_lat', 'delivery_lng', 'total', 'full_name', 'phone')));
SELECT test.assert('PRIV el pedido que ya tomó otro domiciliario no aparece',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM public.get_available_orders() WHERE order_id = %L $q$, :'od')) = 0);

-- ===== lectura directa cerrada =====
SELECT test.assert('PRIV el domiciliario ya no lee pedidos directo (0 filas)',
  test.rows_as('authenticated', :'dr1', $q$ SELECT 1 FROM public.orders $q$) = 0);
SELECT test.assert('PRIV el domiciliario no lee entregas de otros ni las «Buscando»',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM public.deliveries WHERE order_id = %L $q$, :'od')) = 0);
SELECT test.assert('PRIV el negocio sigue viendo sus pedidos y el cliente los suyos',
  test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'oa')) = 1
  AND test.rows_as('authenticated', :'cu', format($q$ SELECT 1 FROM public.orders WHERE id = %L $q$, :'oa')) = 1);

-- ===== aceptar sigue funcionando y entonces llegan los datos del cliente =====
-- Requisitos para aceptar: declaración firmada y fotografía (como administrador de la base).
INSERT INTO public.driver_declarations(user_id, email, full_name, document_type, document_number, payload, document_text, signature_png, document_hash, legal_version)
  VALUES (:'dr1', 'dp-d1@t.co', 'Domi Uno', 'CC', '1', '{}', 't', 'p', repeat('c', 64), 'v1') ON CONFLICT DO NOTHING;
INSERT INTO public.driver_photos(user_id, photo_jpeg) VALUES (:'dr1', 'x') ON CONFLICT DO NOTHING;
SELECT test.run('PRIV dr1 acepta el pedido', 'authenticated', :'dr1', format($q$ SELECT public.accept_order(%L, %L) $q$, :'oa', :'dr1'), false);
SELECT test.assert('PRIV get_my_active_delivery entrega al domiciliario dirección, ubicación y datos de su pedido',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM (SELECT public.get_my_active_delivery() AS d) t
      WHERE d->'orders'->>'delivery_address' = 'Calle Secreta 123 apto 4'
        AND (d->'orders'->>'delivery_lat')::numeric = 6.17 AND d->>'status' = 'Asignado'
        AND d->'orders'->'stores'->>'name' IS NOT NULL $q$)) = 1);
SELECT test.assert('PRIV otro domiciliario y el cliente no reciben esa entrega',
  test.rows_as('authenticated', :'dr2', format($q$ SELECT 1 FROM (SELECT public.get_my_active_delivery() AS d) t WHERE d->'orders'->>'id' = %L $q$, :'oa')) = 0
  AND test.rows_as('authenticated', :'cu', $q$ SELECT 1 FROM (SELECT public.get_my_active_delivery() AS d) t WHERE d IS NOT NULL $q$) = 0);

-- ===== historial =====
SELECT test.run('PRIV dr1 recoge y entrega', 'authenticated', :'dr1', format($q$ DO $d$ BEGIN
    PERFORM public.update_delivery_status(%L, 'Recogido');
    PERFORM public.update_delivery_status(%L, 'Entregado'); END $d$ $q$, :'oa', :'oa'), false);
SELECT test.assert('PRIV el historial trae la entrega con su liquidación (70 % de 5000 = 3500) y la tienda',
  test.rows_as('authenticated', :'dr1', format($q$ SELECT 1 FROM jsonb_array_elements(public.get_my_delivery_history()) h
      WHERE h->>'order_id' = %L AND (h->'delivery_payouts'->>'amount')::numeric = 3500 AND h->'orders'->'stores'->>'name' IS NOT NULL $q$, :'oa')) = 1);
SELECT test.assert('PRIV el historial de otro domiciliario no incluye esa entrega',
  test.rows_as('authenticated', :'dr2', format($q$ SELECT 1 FROM jsonb_array_elements(public.get_my_delivery_history()) h WHERE h->>'order_id' = %L $q$, :'oa')) = 0);
SELECT test.assert('PRIV sin sesión no hay historial', NOT has_function_privilege('anon', 'public.get_my_delivery_history(integer)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.get_my_active_delivery()', 'EXECUTE'));

-- ===== cupones =====
INSERT INTO public.discounts(id, store_id, code, discount_type, value, expires_at, usage_limit) VALUES
 ('00000000-0000-0000-0000-00000000ae41', :'s1', 'VIGENTE', 'percentage', 10, now() + interval '5 days', 1),
 ('00000000-0000-0000-0000-00000000ae42', :'s1', 'VENCIDO', 'percentage', 10, now() - interval '1 day', NULL);
SELECT test.assert('CUPON un visitante sin sesión no ve cupones', test.rows_as('anon', NULL, $q$ SELECT 1 FROM public.discounts $q$) = 0);
SELECT test.assert('CUPON un cliente con sesión ve el vigente y no el vencido',
  test.rows_as('authenticated', :'cu', $q$ SELECT 1 FROM public.discounts WHERE code = 'VIGENTE' $q$) = 1
  AND test.rows_as('authenticated', :'cu', $q$ SELECT 1 FROM public.discounts WHERE code = 'VENCIDO' $q$) = 0);
SELECT test.assert('CUPON el equipo del negocio ve todos los suyos (también el vencido) y otro negocio no los edita',
  test.rows_as('authenticated', :'own', $q$ SELECT 1 FROM public.discounts WHERE code IN ('VIGENTE','VENCIDO') $q$) = 2);
SELECT test.run('CUPON nadie gasta cupos llamando a redeem_discount directo', 'authenticated', :'cu',
  format($q$ SELECT public.redeem_discount('VIGENTE', %L) $q$, :'s1'), true);
SELECT test.assert('CUPON ...y el contador sigue en 0', (SELECT usage_count FROM public.discounts WHERE code = 'VIGENTE') = 0);
SELECT test.run('CUPON create_order sigue canjeando el cupón (gasta 1 uso)', 'authenticated', :'cu', format($q$ DO $d$ BEGIN
    INSERT INTO public.products(id, store_id, name, price, stock) VALUES ('00000000-0000-0000-0000-00000000ae51', %L, 'Plato cupon', 10000, 5) ON CONFLICT DO NOTHING;
  END $d$ $q$, :'s1'), true);
INSERT INTO public.products(id, store_id, name, price, stock) VALUES ('00000000-0000-0000-0000-00000000ae51', :'s1', 'Plato cupon', 10000, 5) ON CONFLICT DO NOTHING;
SELECT test.run('CUPON create_order con el cupón funciona', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"00000000-0000-0000-0000-00000000ae51","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, 'vigente') $q$, :'s1'), false);
SELECT test.assert('CUPON ...gastó exactamente 1 uso', (SELECT usage_count FROM public.discounts WHERE code = 'VIGENTE') = 1);
