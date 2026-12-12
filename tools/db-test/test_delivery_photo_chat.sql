-- Foto de entrega en el chat y detalle del historial (migración 20261031). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set adm  '00000000-0000-0000-0000-0000000000a1'
\set pc   '00000000-0000-0000-0000-00000000c003'
\set pc2  '00000000-0000-0000-0000-00000000c004'
\set pd1  '00000000-0000-0000-0000-00000000c001'
\set pd2  '00000000-0000-0000-0000-00000000c002'
\set po   '00000000-0000-0000-0000-00000000c021'
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'pc',  'pc-c@t.co',  '{"role":"cliente","full_name":"Cliente Foto"}'),
 (:'pc2', 'pc-c2@t.co', '{"role":"cliente","full_name":"Otro Cliente"}'),
 (:'pd1', 'pc-d1@t.co', '{"role":"domiciliario","full_name":"Domi Foto"}'),
 (:'pd2', 'pc-d2@t.co', '{"role":"domiciliario","full_name":"Domi Otro"}');
SELECT id AS ps1 FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_fee, delivery_address, payment_method)
  VALUES (:'po', :'pc', :'ps1', 'En curso', 20000, 5000, 'Calle 9 # 8-7', 'efectivo');
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address)
  VALUES (:'po', :'pd1', 'Asignado', 'Calle 9 # 8-7');
SELECT id AS pp1 FROM public.products WHERE store_id = :'ps1' LIMIT 1 \gset
INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (:'po', :'pp1', 2, 7500);

-- ===== publicar la foto en el chat =====
SELECT test.assert('PHOTO anon no ejecuta las funciones nuevas',
  NOT has_function_privilege('anon', 'public.post_delivery_photo_message(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.get_my_delivery_detail(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.can_read_delivery_proof(text)', 'EXECUTE'));
SELECT test.run('PHOTO sin foto registrada no se publica nada', 'authenticated', :'pd1',
  format($q$ SELECT public.post_delivery_photo_message(%L) $q$, :'po'), true);

INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', :'pd1' || '/' || :'po' || '/1.jpg');
SELECT test.run('PHOTO el domiciliario registra su foto', 'authenticated', :'pd1',
  format($q$ SELECT public.save_delivery_proof(%L, %L) $q$, :'po', :'pd1' || '/' || :'po' || '/1.jpg'), false);

SELECT test.run('PHOTO otro domiciliario no publica en una entrega ajena', 'authenticated', :'pd2',
  format($q$ SELECT public.post_delivery_photo_message(%L) $q$, :'po'), true);
SELECT test.run('PHOTO el cliente no publica fotos', 'authenticated', :'pc',
  format($q$ SELECT public.post_delivery_photo_message(%L) $q$, :'po'), true);
SELECT test.run('PHOTO el domiciliario asignado publica la foto en el chat', 'authenticated', :'pd1',
  format($q$ SELECT public.post_delivery_photo_message(%L) $q$, :'po'), false);
SELECT test.run('PHOTO publicar dos veces no duplica el mensaje', 'authenticated', :'pd1',
  format($q$ SELECT public.post_delivery_photo_message(%L) $q$, :'po'), false);
SELECT test.assert('PHOTO queda UN mensaje con la foto, del domiciliario',
  (SELECT count(*) FROM public.order_messages WHERE order_id = :'po' AND image_path = :'pd1' || '/' || :'po' || '/1.jpg' AND sender_role = 'domiciliario') = 1);

-- ===== quién lo ve =====
SELECT test.assert('PHOTO el cliente del pedido y el domiciliario ven el mensaje; otro cliente no',
  test.rows_as('authenticated', :'pc',  format($q$ SELECT 1 FROM public.order_messages WHERE order_id = %L AND image_path IS NOT NULL $q$, :'po')) = 1
  AND test.rows_as('authenticated', :'pd1', format($q$ SELECT 1 FROM public.order_messages WHERE order_id = %L AND image_path IS NOT NULL $q$, :'po')) = 1
  AND test.rows_as('authenticated', :'pc2', format($q$ SELECT 1 FROM public.order_messages WHERE order_id = %L AND image_path IS NOT NULL $q$, :'po')) = 0);
SELECT test.assert('PHOTO el cliente del pedido lee la foto del bucket; otro cliente, otro domiciliario y el negocio no; el admin sí',
  test.rows_as('authenticated', :'pc',  format($q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' AND name = %L $q$, :'pd1' || '/' || :'po' || '/1.jpg')) = 1
  AND test.rows_as('authenticated', :'pc2', format($q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' AND name = %L $q$, :'pd1' || '/' || :'po' || '/1.jpg')) = 0
  AND test.rows_as('authenticated', :'pd2', format($q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' AND name = %L $q$, :'pd1' || '/' || :'po' || '/1.jpg')) = 0
  AND test.rows_as('authenticated', :'own', format($q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' AND name = %L $q$, :'pd1' || '/' || :'po' || '/1.jpg')) = 0
  AND test.rows_as('authenticated', :'adm', format($q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' AND name = %L $q$, :'pd1' || '/' || :'po' || '/1.jpg')) = 1);
SELECT test.run('PHOTO el mensaje de texto sigue limitado a 500 caracteres', 'authenticated', :'pd1',
  format($q$ SELECT public.send_order_message(%L, repeat('a', 501)) $q$, :'po'), true);

-- ===== detalle del historial =====
SELECT test.run('PHOTO una entrega aún en curso no tiene detalle de historial', 'authenticated', :'pd1',
  format($q$ SELECT public.get_my_delivery_detail(%L) $q$, :'po'), true);
SELECT test.run('PHOTO el domiciliario completa la entrega', 'authenticated', :'pd1',
  format($q$ SELECT public.update_delivery_status(%L, 'Entregado') $q$, :'po'), false);
SELECT test.run('PHOTO el domiciliario abre el detalle de su entrega completada', 'authenticated', :'pd1',
  format($q$ SELECT public.get_my_delivery_detail(%L) $q$, :'po'), false);
SELECT test.run('PHOTO otro domiciliario no abre el detalle ajeno', 'authenticated', :'pd2',
  format($q$ SELECT public.get_my_delivery_detail(%L) $q$, :'po'), true);
SELECT test.run('PHOTO el cliente no abre el detalle del domiciliario', 'authenticated', :'pc',
  format($q$ SELECT public.get_my_delivery_detail(%L) $q$, :'po'), true);
SELECT test.assert('PHOTO el detalle trae productos, foto y NO el teléfono del cliente',
  (SELECT d::text FROM (SELECT public.get_my_delivery_detail(:'po') AS d) q) LIKE '%"quantity": 2%'
  AND (SELECT d::text FROM (SELECT public.get_my_delivery_detail(:'po') AS d) q) LIKE '%1.jpg%'
  AND (SELECT d::text FROM (SELECT public.get_my_delivery_detail(:'po') AS d) q) NOT LIKE '%phone%');
