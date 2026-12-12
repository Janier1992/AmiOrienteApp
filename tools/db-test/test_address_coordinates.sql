-- Direcciones con ubicación real (migración 20261032). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set adm  '00000000-0000-0000-0000-0000000000a1'
\set ac1  '00000000-0000-0000-0000-00000000d001'
\set ac2  '00000000-0000-0000-0000-00000000d002'
\set ad1  '00000000-0000-0000-0000-00000000d003'
\set ao   '00000000-0000-0000-0000-00000000d021'
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'ac1', 'ad-c1@t.co', '{"role":"cliente","full_name":"Cliente Uno"}'),
 (:'ac2', 'ad-c2@t.co', '{"role":"cliente","full_name":"Cliente Dos"}'),
 (:'ad1', 'ad-d1@t.co', '{"role":"domiciliario","full_name":"Domi Uno"}');

-- ===== direcciones del cliente =====
SELECT test.assert('ADDR la ciudad ya no tiene «Rionegro» por defecto',
  (SELECT column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='user_addresses' AND column_name='city') IS NULL);
SELECT test.run('ADDR el cliente guarda una dirección con su punto real', 'authenticated', :'ac1',
  format($q$ INSERT INTO public.user_addresses(user_id, name, address_line, city, lat, lng) VALUES (%L, 'Casa', 'Cra 30 28-45', 'Marinilla, Antioquia', 6.1555, -75.3733) $q$, :'ac1'), false);
SELECT test.run('ADDR una dirección sin punto sigue siendo válida (direcciones antiguas)', 'authenticated', :'ac1',
  format($q$ INSERT INTO public.user_addresses(user_id, name, address_line) VALUES (%L, 'Finca', 'Vereda Las Mercedes') $q$, :'ac1'), false);
SELECT test.run('ADDR no se guarda solo la latitud', 'authenticated', :'ac1',
  format($q$ INSERT INTO public.user_addresses(user_id, name, address_line, lat) VALUES (%L, 'X', 'Y', 6.1) $q$, :'ac1'), true);
SELECT test.run('ADDR no se guarda un punto fuera de Colombia', 'authenticated', :'ac1',
  format($q$ INSERT INTO public.user_addresses(user_id, name, address_line, lat, lng) VALUES (%L, 'X', 'Y', 40.4, -3.7) $q$, :'ac1'), true);
SELECT test.assert('ADDR cada cliente ve solo sus direcciones',
  test.rows_as('authenticated', :'ac1', $q$ SELECT 1 FROM public.user_addresses $q$) = 2
  AND test.rows_as('authenticated', :'ac2', $q$ SELECT 1 FROM public.user_addresses $q$) = 0);
SELECT test.run('ADDR otro cliente no puede guardar una dirección a nombre ajeno', 'authenticated', :'ac2',
  format($q$ INSERT INTO public.user_addresses(user_id, name, address_line, lat, lng) VALUES (%L, 'X', 'Y', 6.1, -75.3) $q$, :'ac1'), true);
SELECT test.run('ADDR el cliente mueve el punto de su dirección', 'authenticated', :'ac1',
  $q$ UPDATE public.user_addresses SET lat = 6.16, lng = -75.37 WHERE name = 'Casa' $q$, false);
SELECT test.assert('ADDR …y quedó guardado',
  EXISTS (SELECT 1 FROM public.user_addresses WHERE name = 'Casa' AND lat = 6.16 AND lng = -75.37));

-- ===== ubicación del negocio =====
SELECT id AS as1 FROM public.stores WHERE owner_id = :'own' \gset
SELECT test.run('STORELOC el dueño marca la ubicación de su negocio', 'authenticated', :'own',
  format($q$ UPDATE public.stores SET latitude = 6.1503, longitude = -75.3737 WHERE id = %L $q$, :'as1'), false);
SELECT test.assert('STORELOC …y quedó guardada',
  EXISTS (SELECT 1 FROM public.stores WHERE id = :'as1' AND latitude = 6.1503 AND longitude = -75.3737));
SELECT test.run('STORELOC una coordenada sola se rechaza', 'authenticated', :'own',
  format($q$ UPDATE public.stores SET longitude = NULL WHERE id = %L $q$, :'as1'), true);
SELECT test.run('STORELOC un punto fuera de Colombia se rechaza', 'authenticated', :'own',
  format($q$ UPDATE public.stores SET latitude = 40.4, longitude = -3.7 WHERE id = %L $q$, :'as1'), true);
SELECT test.run('STORELOC otro usuario intenta mover el negocio ajeno (RLS: 0 filas, sin efecto)', 'authenticated', :'ac2',
  format($q$ UPDATE public.stores SET latitude = 1.5, longitude = -70.5 WHERE id = %L $q$, :'as1'), false);
SELECT test.assert('STORELOC …y el punto del negocio no cambió',
  EXISTS (SELECT 1 FROM public.stores WHERE id = :'as1' AND latitude = 6.1503 AND longitude = -75.3737));

-- ===== el domiciliario ve el punto de recogida =====
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_fee, delivery_address, payment_method, delivery_lat, delivery_lng)
  VALUES (:'ao', :'ac1', :'as1', 'En curso', 20000, 5000, 'Cra 30 28-45', 'efectivo', 6.16, -75.37);
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address)
  VALUES (:'ao', :'ad1', 'Asignado', 'Cra 30 28-45');
SELECT test.assert('STORELOC el domiciliario recibe la latitud y longitud del negocio de su entrega',
  test.rows_as('authenticated', :'ad1', $q$ SELECT 1 FROM (SELECT public.get_my_active_delivery() AS r) q
     WHERE (r->'orders'->'stores'->>'latitude')::numeric = 6.1503 AND (r->'orders'->'stores'->>'longitude')::numeric = -75.3737 $q$) = 1);
