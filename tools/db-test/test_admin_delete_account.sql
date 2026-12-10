-- Eliminar cuentas por completo desde administración (se ejecuta sobre la base "después").
-- Usa el admin a1 y crea sus propias cuentas (ids …ad0x) para no tocar los datos de otras pruebas.
\set adm '00000000-0000-0000-0000-0000000000a1'
\set own '00000000-0000-0000-0000-0000000000b1'
\set cx  '00000000-0000-0000-0000-00000000ad01'
\set dx  '00000000-0000-0000-0000-00000000ad02'
\set ox  '00000000-0000-0000-0000-00000000ad03'
\set cy  '00000000-0000-0000-0000-00000000ad04'
\set orf '00000000-0000-0000-0000-00000000ad05'
\set adm2 '00000000-0000-0000-0000-00000000ad06'
\set o1 '00000000-0000-0000-0000-00000000ad11'
\set o2 '00000000-0000-0000-0000-00000000ad12'
\set o3 '00000000-0000-0000-0000-00000000ad13'
\set o4 '00000000-0000-0000-0000-00000000ad14'
\set o5 '00000000-0000-0000-0000-00000000ad15'

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cx', 'cx@t.co', '{"role":"cliente","full_name":"Cliente X"}'),
 (:'dx', 'dx@t.co', '{"role":"domiciliario","full_name":"Domi X"}'),
 (:'ox', 'ox@t.co', '{"role":"tienda","store_name":"Tienda X","service_category":"Restaurante","category":"Restaurante","address":"Calle 9"}'),
 (:'cy', 'cy@t.co', '{"role":"cliente","full_name":"Cliente Y"}'),
 (:'adm2', 'adm2@t.co', '{"role":"cliente"}');
UPDATE public.profiles SET role = 'admin' WHERE id = :'adm2';
-- Cuenta de acceso sin perfil (registro a medias o negocio borrado a mano)
INSERT INTO auth.users(id, email) VALUES (:'orf', 'huerfano@t.co');
DELETE FROM public.profiles WHERE id = :'orf';

SELECT id AS sx FROM public.stores WHERE owner_id = :'ox' \gset
SELECT id AS sown FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO public.products(id, store_id, name, price) VALUES ('00000000-0000-0000-0000-00000000ad21', :'sx', 'Plato X', 10000);
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_address) VALUES
 (:'o1', :'cx', :'sown', 'Entregado', 5000, 'Calle 1'),          -- pedido ya terminado del cliente X en otra tienda
 (:'o2', :'cy', :'sx', 'Entregado', 7000, 'Calle 2'),            -- pedido terminado de otro cliente en la tienda X
 (:'o3', :'cy', :'sown', 'En curso', 8000, 'Calle 3'),           -- pedido de otro cliente que llevaba el domiciliario X
 (:'o4', :'cx', :'sown', 'Confirmado', 9000, 'Calle 4');         -- pedido sin terminar del cliente X
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address) VALUES
 (:'o3', :'dx', 'Recogido', 'Calle 3');
INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (:'o2', '00000000-0000-0000-0000-00000000ad21', 1, 10000);
INSERT INTO public.driver_declarations(user_id, email, full_name, document_type, document_number, payload, document_text, signature_png, document_hash, legal_version)
 VALUES (:'dx', 'dx@t.co', 'Domi X', 'CC', '123', '{}', 'texto', 'png', repeat('a',64), 'v1'),
        (NULL, 'DX@t.co', 'Domi X', 'CC', '123', '{}', 'texto', 'png', repeat('b',64), 'v1');
INSERT INTO public.client_errors(user_id, source, message, fingerprint) VALUES (:'dx', 'error', 'falla de prueba', 'fp-ad');
INSERT INTO public.delivery_releases(order_id, delivery_person_id, reason) VALUES (:'o3', :'dx', 'motivo anterior');
INSERT INTO public.delivery_locations(delivery_person_id, lat, lng) VALUES (:'dx', 6.1, -75.3) ON CONFLICT (delivery_person_id) DO UPDATE SET lat = 6.1;
INSERT INTO public.legal_consents(user_id, document, version) VALUES (:'cx', 'terms', 'v1');

-- Permisos
SELECT test.assert('BORRAR anon no puede ejecutar', NOT has_function_privilege('anon','public.admin_delete_account(uuid,boolean)','EXECUTE')
  AND NOT has_function_privilege('anon','public.admin_list_accounts(text)','EXECUTE'));
SELECT test.run('BORRAR un cliente no puede borrar cuentas', 'authenticated', :'cy', format($q$ SELECT public.admin_delete_account(%L) $q$, :'cx'), true);
SELECT test.run('BORRAR el dueño de un negocio no puede borrar cuentas', 'authenticated', :'own', format($q$ SELECT public.admin_delete_account(%L) $q$, :'cx'), true);
SELECT test.run('BORRAR un cliente no puede listar cuentas', 'authenticated', :'cy', $q$ SELECT * FROM public.admin_list_accounts() $q$, true);
SELECT test.run('BORRAR el admin no puede borrarse a sí mismo', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'adm'), true);
SELECT test.run('BORRAR el admin no puede borrar a otro admin', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'adm2'), true);
SELECT test.run('BORRAR cuenta inexistente -> error', 'authenticated', :'adm', $q$ SELECT public.admin_delete_account('00000000-0000-0000-0000-00000000ffff') $q$, true);
SELECT test.assert('BORRAR los intentos bloqueados no borraron nada',
  (SELECT count(*) FROM auth.users WHERE id IN (:'cx', :'adm', :'adm2'))=3);

-- Listado: incluye la cuenta sin perfil; busca por correo
SELECT test.assert('LISTA el admin ve las cuentas, también la que no tiene perfil',
  test.rows_as('authenticated', :'adm', $q$ SELECT 1 FROM public.admin_list_accounts() WHERE email='huerfano@t.co' AND NOT has_profile $q$)=1);
SELECT test.assert('LISTA busca por correo y por nombre de negocio',
  test.rows_as('authenticated', :'adm', $q$ SELECT 1 FROM public.admin_list_accounts('cx@t.co') $q$)=1
  AND test.rows_as('authenticated', :'adm', $q$ SELECT 1 FROM public.admin_list_accounts('tienda x') WHERE stores = 'Tienda X' $q$)=1);
SELECT test.assert('LISTA cuenta los pedidos sin terminar',
  test.rows_as('authenticated', :'adm', $q$ SELECT 1 FROM public.admin_list_accounts('cx@t.co') WHERE open_orders = 1 $q$)=1);

-- Cliente con pedido sin terminar: rechaza salvo confirmación
SELECT test.run('BORRAR cliente con pedido sin terminar -> pide confirmar', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'cx'), true);
SELECT test.assert('BORRAR sin confirmar no borró nada', EXISTS (SELECT 1 FROM auth.users WHERE id=:'cx') AND EXISTS (SELECT 1 FROM public.orders WHERE id=:'o4'));
SELECT test.run('BORRAR cliente con confirmación', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L, true) $q$, :'cx'), false);
SELECT test.assert('BORRAR cliente: no queda cuenta, perfil, pedidos ni consentimientos',
  NOT EXISTS (SELECT 1 FROM auth.users WHERE id=:'cx') AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=:'cx')
  AND NOT EXISTS (SELECT 1 FROM public.orders WHERE customer_id=:'cx')
  AND NOT EXISTS (SELECT 1 FROM public.legal_consents WHERE user_id=:'cx'));
SELECT test.assert('BORRAR cliente: no toca pedidos de otras personas',
  (SELECT count(*) FROM public.orders WHERE id IN (:'o2', :'o3'))=2);
SELECT test.assert('BORRAR el correo queda libre para volver a registrarse',
  (SELECT count(*) FROM auth.users WHERE email='cx@t.co')=0 AND (SELECT count(*) FROM public.profiles WHERE email='cx@t.co')=0);

-- Domiciliario con un pedido En curso: el pedido se libera y no queda rastro suyo
SELECT test.run('BORRAR domiciliario', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'dx'), false);
SELECT test.assert('BORRAR domiciliario: su pedido en curso queda libre («En preparación» porque ya lo había recogido)',
  (SELECT status FROM public.orders WHERE id=:'o3')='En preparación'
  AND (SELECT delivery_person_id IS NULL AND status='Buscando' FROM public.deliveries WHERE order_id=:'o3'));
SELECT test.assert('BORRAR domiciliario: no quedan declaraciones (ni la sin vincular con su correo), errores, devoluciones, ubicación ni cuenta',
  NOT EXISTS (SELECT 1 FROM public.driver_declarations WHERE lower(email)='dx@t.co' OR user_id=:'dx')
  AND NOT EXISTS (SELECT 1 FROM public.client_errors WHERE fingerprint='fp-ad')
  AND NOT EXISTS (SELECT 1 FROM public.delivery_releases WHERE reason='motivo anterior')
  AND NOT EXISTS (SELECT 1 FROM public.delivery_locations WHERE delivery_person_id=:'dx')
  AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id=:'dx'));

-- Dueño de negocio: se va el negocio con todo lo suyo; el cliente de otra tienda queda intacto
SELECT test.run('BORRAR dueño de negocio', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'ox'), false);
SELECT test.assert('BORRAR dueño: no quedan negocio, productos, pedidos de su tienda, movimientos ni cuenta',
  NOT EXISTS (SELECT 1 FROM public.stores WHERE id=:'sx') AND NOT EXISTS (SELECT 1 FROM public.products WHERE store_id=:'sx')
  AND NOT EXISTS (SELECT 1 FROM public.orders WHERE store_id=:'sx') AND NOT EXISTS (SELECT 1 FROM public.transactions WHERE store_id=:'sx')
  AND NOT EXISTS (SELECT 1 FROM public.store_members WHERE store_id=:'sx') AND NOT EXISTS (SELECT 1 FROM public.subscriptions WHERE store_id=:'sx')
  AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id=:'ox'));
SELECT test.assert('BORRAR dueño: el cliente Y y la otra tienda siguen intactos',
  EXISTS (SELECT 1 FROM auth.users WHERE id=:'cy') AND EXISTS (SELECT 1 FROM public.stores WHERE id=:'sown')
  AND EXISTS (SELECT 1 FROM public.orders WHERE id=:'o3'));

-- Cuenta de acceso sin perfil
SELECT test.run('BORRAR cuenta sin perfil', 'authenticated', :'adm', format($q$ SELECT public.admin_delete_account(%L) $q$, :'orf'), false);
SELECT test.assert('BORRAR cuenta sin perfil: desaparece', NOT EXISTS (SELECT 1 FROM auth.users WHERE id=:'orf'));
