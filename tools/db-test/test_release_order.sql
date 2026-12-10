-- Devolver un pedido «En curso» (se ejecuta sobre la base "después"; usa los usuarios de test_order_chat.sql).
\set cu '00000000-0000-0000-0000-0000000000c1'
\set dr '00000000-0000-0000-0000-0000000000d3'
\set dr2 '00000000-0000-0000-0000-0000000000d2'
\set own '00000000-0000-0000-0000-0000000000b1'
\set adm '00000000-0000-0000-0000-0000000000a1'
\set oa '00000000-0000-0000-0000-00000000ee01'
\set ob '00000000-0000-0000-0000-00000000ee02'
\set oc '00000000-0000-0000-0000-00000000ee03'

SELECT id AS sid FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_address) VALUES
 (:'oa', :'cu', :'sid', 'En curso', 1000, 'Calle A'),
 (:'ob', :'cu', :'sid', 'En curso', 1000, 'Calle B'),
 (:'oc', :'cu', :'sid', 'Entregado', 1000, 'Calle C');
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address) VALUES
 (:'oa', :'dr', 'Asignado', 'Calle A'),
 (:'ob', :'dr', 'Recogido', 'Calle B'),
 (:'oc', :'dr', 'Entregado', 'Calle C');
INSERT INTO public.order_messages(order_id, sender_id, sender_role, body) VALUES
 (:'oa', :'cu', 'cliente', 'hola'), (:'oa', :'dr', 'domiciliario', 'voy');
INSERT INTO public.delivery_locations(delivery_person_id, lat, lng) VALUES (:'dr', 6.15, -75.37) ON CONFLICT (delivery_person_id) DO UPDATE SET lat = 6.15;

SELECT test.assert('DEVOL anon no puede ejecutar release_order', NOT has_function_privilege('anon','public.release_order(uuid,text,boolean)','EXECUTE'));
SELECT test.run('DEVOL anon -> bloqueado', 'anon', NULL, format($q$ SELECT public.release_order(%L, 'prueba de motivo', false) $q$, :'oa'), true);
SELECT test.run('DEVOL otro domiciliario no puede soltar el pedido de otro', 'authenticated', :'dr2', format($q$ SELECT public.release_order(%L, 'prueba de motivo', false) $q$, :'oa'), true);
SELECT test.run('DEVOL el cliente no puede', 'authenticated', :'cu', format($q$ SELECT public.release_order(%L, 'prueba de motivo', false) $q$, :'oa'), true);
SELECT test.run('DEVOL el dueño del negocio no puede', 'authenticated', :'own', format($q$ SELECT public.release_order(%L, 'prueba de motivo', false) $q$, :'oa'), true);
SELECT test.run('DEVOL sin motivo -> bloqueado', 'authenticated', :'dr', format($q$ SELECT public.release_order(%L, '  ', false) $q$, :'oa'), true);
SELECT test.run('DEVOL un pedido ya entregado no se puede devolver', 'authenticated', :'dr', format($q$ SELECT public.release_order(%L, 'prueba de motivo', false) $q$, :'oc'), true);
SELECT test.assert('DEVOL nada cambió con los intentos bloqueados',
  (SELECT status FROM public.orders WHERE id=:'oa')='En curso'
  AND (SELECT delivery_person_id FROM public.deliveries WHERE order_id=:'oa')=:'dr'::uuid
  AND (SELECT count(*) FROM public.delivery_releases WHERE order_id=:'oa')=0);

-- Antes de recoger: vuelve a «Listo para recogida»
SELECT test.run('DEVOL el domiciliario asignado devuelve un pedido que no recogió', 'authenticated', :'dr', format($q$ SELECT public.release_order(%L, 'Se me dañó la moto', false) $q$, :'oa'), false);
SELECT test.assert('DEVOL el pedido vuelve a «Listo para recogida» y la entrega queda libre',
  (SELECT status FROM public.orders WHERE id=:'oa')='Listo para recogida'
  AND (SELECT delivery_person_id IS NULL AND status='Buscando' FROM public.deliveries WHERE order_id=:'oa'));
SELECT test.assert('DEVOL queda registrado quién y por qué', (SELECT count(*) FROM public.delivery_releases WHERE order_id=:'oa' AND reason='Se me dañó la moto' AND NOT picked_up AND delivery_person_id=:'dr'::uuid)=1);
SELECT test.assert('DEVOL se borró el chat de esa asignación', (SELECT count(*) FROM public.order_messages WHERE order_id=:'oa')=0);
SELECT test.assert('DEVOL el domiciliario ya no tiene el pedido entre sus entregas (ni puede devolverlo otra vez)',
  test.rows_as('authenticated', :'dr', format('SELECT 1 FROM public.deliveries WHERE order_id=%L AND delivery_person_id IS NOT NULL', :'oa'))=0);
SELECT test.run('DEVOL no se puede devolver dos veces', 'authenticated', :'dr', format($q$ SELECT public.release_order(%L, 'otra vez', false) $q$, :'oa'), true);
SELECT test.assert('DEVOL el negocio ve el motivo; el domiciliario ve el suyo; otro domiciliario no ve nada',
  test.rows_as('authenticated', :'own', format('SELECT 1 FROM public.delivery_releases WHERE order_id=%L', :'oa'))=1
  AND test.rows_as('authenticated', :'dr', format('SELECT 1 FROM public.delivery_releases WHERE order_id=%L', :'oa'))=1
  AND test.rows_as('authenticated', :'dr2', format('SELECT 1 FROM public.delivery_releases WHERE order_id=%L', :'oa'))=0);
SELECT test.assert('DEVOL nadie escribe directo en delivery_releases',
  NOT has_table_privilege('authenticated','public.delivery_releases','INSERT') AND NOT has_table_privilege('anon','public.delivery_releases','SELECT'));

-- Otro domiciliario toma el pedido devuelto
SELECT test.run('DEVOL otro domiciliario puede aceptar el pedido devuelto', 'authenticated', :'dr2', format($q$ SELECT public.accept_order(%L, %L) $q$, :'oa', :'dr2'), false);
SELECT test.assert('DEVOL el pedido pasa al nuevo domiciliario',
  (SELECT delivery_person_id FROM public.deliveries WHERE order_id=:'oa')=:'dr2'::uuid AND (SELECT status FROM public.orders WHERE id=:'oa')='En curso');

-- Después de recoger: vuelve a «En preparación» para que el negocio lo marque «Listo» al tenerlo de vuelta
SELECT test.run('DEVOL pedido ya recogido (Recogido) -> «En preparación»', 'authenticated', :'dr', format($q$ SELECT public.release_order(%L, 'No encuentro la dirección', false) $q$, :'ob'), false);
SELECT test.assert('DEVOL queda «En preparación» y marcado como recogido en el registro',
  (SELECT status FROM public.orders WHERE id=:'ob')='En preparación'
  AND (SELECT picked_up FROM public.delivery_releases WHERE order_id=:'ob')
  AND test.rows_as('authenticated', :'dr2', 'SELECT 1 FROM public.orders WHERE status=''Listo para recogida'' AND id=''' || :'ob' || '''')=0);
SELECT test.assert('DEVOL se borró la posición del domiciliario que ya no tiene entregas en curso',
  (SELECT count(*) FROM public.delivery_locations WHERE delivery_person_id=:'dr')=0);

-- El administrador también puede
UPDATE public.orders SET status='En curso' WHERE id=:'ob';
UPDATE public.deliveries SET delivery_person_id=:'dr', status='Asignado' WHERE order_id=:'ob';
SELECT test.run('DEVOL un administrador puede devolver un pedido atascado', 'authenticated', :'adm', format($q$ SELECT public.release_order(%L, 'Atascado por soporte', true) $q$, :'ob'), false);
