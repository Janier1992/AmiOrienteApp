-- Foto de entrega y avisos push (migración 20261027). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set adm  '00000000-0000-0000-0000-0000000000a1'
\set cu   '00000000-0000-0000-0000-00000000b003'
\set dr1  '00000000-0000-0000-0000-00000000b001'
\set dr2  '00000000-0000-0000-0000-00000000b002'
\set op   '00000000-0000-0000-0000-00000000b021'
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cu',  'pf-c@t.co',  '{"role":"cliente","full_name":"Cliente Prueba"}'),
 (:'dr1', 'pf-d1@t.co', '{"role":"domiciliario","full_name":"Domi Uno"}'),
 (:'dr2', 'pf-d2@t.co', '{"role":"domiciliario","full_name":"Domi Dos"}');
SELECT id AS s1 FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_fee, delivery_address, payment_method)
  VALUES (:'op', :'cu', :'s1', 'En curso', 20000, 5000, 'Calle 1 # 2-3', 'efectivo');
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address)
  VALUES (:'op', :'dr1', 'Asignado', 'Calle 1 # 2-3');

-- ===== bucket privado =====
SELECT test.assert('PROOF el bucket delivery-proofs es privado, de 5 MB y solo imágenes',
  EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'delivery-proofs' AND NOT public AND file_size_limit = 5242880
          AND allowed_mime_types @> ARRAY['image/jpeg']));

-- ===== subir =====
SELECT test.run('PROOF el domiciliario sube la foto de SU entrega en curso', 'authenticated', :'dr1',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr1' || '/' || :'op' || '/1.jpg'), false);
SELECT test.run('PROOF otro domiciliario no sube a la entrega ajena', 'authenticated', :'dr2',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr2' || '/' || :'op' || '/1.jpg'), true);
SELECT test.run('PROOF nadie sube bajo la carpeta de otro usuario', 'authenticated', :'dr2',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr1' || '/' || :'op' || '/2.jpg'), true);
SELECT test.run('PROOF el cliente no sube pruebas', 'authenticated', :'cu',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'cu' || '/' || :'op' || '/3.jpg'), true);
SELECT test.run('PROOF sin sesión no se sube nada', 'anon', NULL,
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr1' || '/' || :'op' || '/4.jpg'), true);
SELECT test.run('PROOF una ruta sin pedido válido se rechaza', 'authenticated', :'dr1',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr1' || '/foto.jpg'), true);

-- ===== leer =====
SELECT test.assert('PROOF el domiciliario ve su foto; el cliente y el negocio no; el admin sí',
  test.rows_as('authenticated', :'dr1', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$) = 1
  AND test.rows_as('authenticated', :'cu',  $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$) = 0
  AND test.rows_as('authenticated', :'own', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$) = 0
  AND test.rows_as('authenticated', :'dr2', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$) = 0
  AND test.rows_as('authenticated', :'adm', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$) = 1);
SELECT test.run('PROOF la evidencia no se borra desde la app', 'authenticated', :'dr1',
  $q$ DELETE FROM storage.objects WHERE bucket_id = 'delivery-proofs' $q$, false);
SELECT test.assert('PROOF …y sigue ahí (0 filas borradas)',
  (SELECT count(*) FROM storage.objects WHERE bucket_id = 'delivery-proofs') = 1);

-- ===== registrar la ruta =====
SELECT test.assert('PROOF anon no ejecuta save_delivery_proof', NOT has_function_privilege('anon', 'public.save_delivery_proof(uuid,text)', 'EXECUTE'));
SELECT test.run('PROOF otro domiciliario no registra foto en la entrega ajena', 'authenticated', :'dr2',
  format($q$ SELECT public.save_delivery_proof(%L, %L) $q$, :'op', :'dr2' || '/' || :'op' || '/1.jpg'), true);
SELECT test.run('PROOF no se registra una ruta de otra carpeta', 'authenticated', :'dr1',
  format($q$ SELECT public.save_delivery_proof(%L, %L) $q$, :'op', :'dr2' || '/' || :'op' || '/1.jpg'), true);
SELECT test.run('PROOF el domiciliario registra la foto de su entrega', 'authenticated', :'dr1',
  format($q$ SELECT public.save_delivery_proof(%L, %L) $q$, :'op', :'dr1' || '/' || :'op' || '/1.jpg'), false);
SELECT test.assert('PROOF la entrega queda con la ruta y la hora',
  EXISTS (SELECT 1 FROM public.deliveries WHERE order_id = :'op' AND proof_path = :'dr1' || '/' || :'op' || '/1.jpg' AND proof_taken_at IS NOT NULL));
SELECT test.run('PROOF completar la entrega sigue funcionando', 'authenticated', :'dr1',
  format($q$ SELECT public.update_delivery_status(%L, 'Entregado') $q$, :'op'), false);
SELECT test.run('PROOF ya entregada, no se suben más fotos', 'authenticated', :'dr1',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('delivery-proofs', %L) $q$, :'dr1' || '/' || :'op' || '/9.jpg'), true);

-- ===== avisos push =====
SELECT test.assert('PUSH la tabla no se toca desde la API (sin permisos)',
  NOT has_table_privilege('authenticated', 'public.push_subscriptions', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.push_subscriptions', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.push_subscriptions', 'SELECT'));
SELECT test.assert('PUSH anon no ejecuta las funciones de suscripción',
  NOT has_function_privilege('anon', 'public.save_push_subscription(text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.delete_push_subscription(text)', 'EXECUTE'));
SELECT test.run('PUSH un usuario registra su dispositivo', 'authenticated', :'dr1',
  $q$ SELECT public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc123456789', 'BPublicKey123456', 'AuthSecret123456', 'Chrome Android') $q$, false);
SELECT test.run('PUSH una suscripción inválida (http, sin claves) se rechaza', 'authenticated', :'dr1',
  $q$ SELECT public.save_push_subscription('http://x', 'a', 'b') $q$, true);
SELECT test.assert('PUSH queda guardada para dr1',
  EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = :'dr1' AND endpoint = 'https://fcm.googleapis.com/fcm/send/abc123456789'));
SELECT test.run('PUSH el mismo teléfono pasa a otro usuario (cuenta compartida)', 'authenticated', :'dr2',
  $q$ SELECT public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc123456789', 'BPublicKey123456', 'AuthSecret123456', 'Chrome Android') $q$, false);
SELECT test.assert('PUSH ahora es de dr2 y sigue siendo una sola fila',
  (SELECT count(*) FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/abc123456789') = 1
  AND EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = :'dr2'));
SELECT test.run('PUSH dr1 no borra la suscripción de dr2', 'authenticated', :'dr1',
  $q$ SELECT public.delete_push_subscription('https://fcm.googleapis.com/fcm/send/abc123456789') $q$, false);
SELECT test.assert('PUSH …y sigue existiendo',
  EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = :'dr2'));
SELECT test.run('PUSH dr2 desactiva sus avisos', 'authenticated', :'dr2',
  $q$ SELECT public.delete_push_subscription('https://fcm.googleapis.com/fcm/send/abc123456789') $q$, false);
SELECT test.assert('PUSH …y la fila desaparece',
  NOT EXISTS (SELECT 1 FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/abc123456789'));
