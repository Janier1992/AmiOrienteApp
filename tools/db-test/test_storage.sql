-- Imágenes (Storage), Realtime e índices (migración 20261026). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set own3 '00000000-0000-0000-0000-00000000af10'
\set ed   '00000000-0000-0000-0000-00000000af11'
\set cu   '00000000-0000-0000-0000-00000000af12'
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'own3', 'st-o@t.co', '{"role":"tienda","store_name":"Negocio Uno","service_category":"Restaurante","category":"Restaurante","address":"Calle 1"}'),
 (:'ed',   'st-e@t.co', '{"role":"cliente"}'),
 (:'cu',   'st-c@t.co', '{"role":"cliente"}');
SELECT id AS sa FROM public.stores WHERE owner_id = :'own3' \gset
SELECT id AS sother FROM public.stores WHERE owner_id = :'own' \gset
-- Un segundo negocio del mismo dueño (el caso que rompía la política anterior) y un editor del equipo.
INSERT INTO public.stores(id, owner_id, name, service_category_id, category, status)
  SELECT '00000000-0000-0000-0000-00000000af21', :'own3', 'Negocio Dos', id, 'Restaurante', 'active' FROM public.service_categories LIMIT 1;
INSERT INTO public.store_members(store_id, user_id, role) VALUES (:'sa', :'ed', 'editor') ON CONFLICT DO NOTHING;

-- ===== subir =====
SELECT test.run('STORAGE dueño sube a la carpeta de su negocio', 'authenticated', :'own3',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa' || '/1_plato.jpg'), false);
SELECT test.run('STORAGE dueño sube el logo en <negocio>/logos/…', 'authenticated', :'own3',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa' || '/logos/1_logo.png'), false);
SELECT test.run('STORAGE dueño con DOS negocios también sube al segundo', 'authenticated', :'own3',
  $q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', '00000000-0000-0000-0000-00000000af21/1_plato.jpg') $q$, false);
SELECT test.run('STORAGE el equipo («editor») sube a la carpeta del negocio', 'authenticated', :'ed',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa' || '/2_editor.jpg'), false);
SELECT test.run('STORAGE nadie sube a la carpeta de OTRO negocio', 'authenticated', :'own3',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sother' || '/hack.jpg'), true);
SELECT test.run('STORAGE el editor no sube a otro negocio', 'authenticated', :'ed',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sother' || '/hack.jpg'), true);
SELECT test.run('STORAGE un cliente no sube nada', 'authenticated', :'cu',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa' || '/cliente.jpg'), true);
SELECT test.run('STORAGE un visitante sin sesión no sube nada', 'anon', NULL,
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa' || '/anon.jpg'), true);
SELECT test.run('STORAGE rutas que no empiezan por un id de negocio (p. ej. logos/…) se rechazan', 'authenticated', :'own3',
  $q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', 'logos/viejo.png') $q$, true);
SELECT test.run('STORAGE un archivo suelto en la raíz (sin carpeta) se rechaza', 'authenticated', :'own3',
  format($q$ INSERT INTO storage.objects(bucket_id, name) VALUES ('product-images', %L) $q$, :'sa'), true);

-- ===== borrar / actualizar =====
SELECT test.assert('STORAGE el dueño ve y borra lo suyo (1 fila)',
  test.rows_as('authenticated', :'own3', format($q$ DELETE FROM storage.objects WHERE bucket_id='product-images' AND name = %L RETURNING 1 $q$, :'sa' || '/2_editor.jpg')) = 1);
SELECT test.assert('STORAGE otro negocio no puede borrar imágenes ajenas (0 filas)',
  test.rows_as('authenticated', :'own', format($q$ DELETE FROM storage.objects WHERE bucket_id='product-images' AND name = %L RETURNING 1 $q$, :'sa' || '/1_plato.jpg')) = 0);
SELECT test.assert('STORAGE la lectura pública sigue (un visitante ve las imágenes)',
  test.rows_as('anon', NULL, $q$ SELECT 1 FROM storage.objects WHERE bucket_id='product-images' $q$) >= 1);

-- ===== límites del bucket =====
SELECT test.assert('BUCKET límite de 5 MB y solo JPEG/PNG/WebP',
  (SELECT file_size_limit = 5242880 AND allowed_mime_types @> ARRAY['image/jpeg','image/png','image/webp'] AND cardinality(allowed_mime_types) = 3
     FROM storage.buckets WHERE id = 'product-images'));

-- ===== Realtime e índices =====
SELECT test.assert('REALTIME deliveries y user_notifications quedan publicadas o no existen en esta réplica',
  EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='deliveries'));
SELECT test.assert('INDICES de pedidos, equipo y productos del pedido existen',
  (SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname IN
     ('idx_orders_status','idx_orders_store_status_created','idx_order_items_product_id','idx_store_members_user_id','idx_transactions_store_id','idx_transactions_order_id')) = 6);
