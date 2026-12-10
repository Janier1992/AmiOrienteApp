-- Máquina de estados y cierre de escrituras directas (migración 20261023). Solo base "después".
\set adm '00000000-0000-0000-0000-0000000000a1'
\set c1  '00000000-0000-0000-0000-0000000000c1'
\set c2  '00000000-0000-0000-0000-0000000000c2'
\set own '00000000-0000-0000-0000-0000000000b1'
\set own2 '00000000-0000-0000-0000-00000000fb01'
\set d1  '00000000-0000-0000-0000-0000000000d1'
\set d2  '00000000-0000-0000-0000-0000000000d2'
\set cz  '00000000-0000-0000-0000-00000000fb02'
\set p1  '00000000-0000-0000-0000-00000000fc01'
\set p2  '00000000-0000-0000-0000-00000000fc02'
\set o1  '00000000-0000-0000-0000-00000000fd01'
\set o2  '00000000-0000-0000-0000-00000000fd02'
\set o3  '00000000-0000-0000-0000-00000000fd03'
\set o4  '00000000-0000-0000-0000-00000000fd04'
\set o5  '00000000-0000-0000-0000-00000000fd05'

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cz', 'cz@t.co', '{"role":"cliente"}'),
 (:'own2', 'own2@t.co', '{"role":"tienda","store_name":"Tienda Dos","service_category":"Restaurante","category":"Restaurante","address":"Calle 2"}');
SELECT id AS s1 FROM public.stores WHERE owner_id = :'own' \gset
SELECT id AS s2 FROM public.stores WHERE owner_id = :'own2' \gset
INSERT INTO public.products(id, store_id, name, price, stock) VALUES (:'p1', :'s1', 'Plato 1', 1000, 5), (:'p2', :'s2', 'Plato 2', 2000, 3);
INSERT INTO public.orders(id, customer_id, store_id, status, total, delivery_fee, delivery_address) VALUES
 (:'o1', :'c1', :'s1', 'Confirmado', 11000, 6000, 'Calle 1'),
 (:'o2', :'c1', :'s1', 'Listo para recogida', 11000, 6000, 'Calle 2'),
 (:'o4', :'cz', :'s1', 'Listo para recogida', 11000, 6000, 'Calle 4'),
 (:'o5', :'c1', :'s1', 'En curso', 11000, 6000, 'Calle 5');
INSERT INTO public.orders(id, customer_id, store_id, status, total, channel, delivery_address) VALUES
 (:'o3', NULL, :'s1', 'Pendiente', 5000, 'mostrador', '{"guest":"mesa 4"}');
INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address) VALUES
 (:'o4', :'d1', 'Asignado', 'Calle 4'),   -- entrega incoherente: el pedido no está «En curso»
 (:'o5', :'d1', 'Asignado', 'Calle 5');

-- ===== deliveries: la API solo lee =====
SELECT test.run('ESTADOS domiciliario no puede insertar una entrega directo', 'authenticated', :'d2',
  format($q$ INSERT INTO public.deliveries(order_id, delivery_person_id, status, delivery_address) VALUES (%L, %L, 'Asignado', 'x') $q$, :'o2', :'d2'), true);
SELECT test.run('ESTADOS domiciliario asignado no puede marcar su entrega «Entregado» con UPDATE directo', 'authenticated', :'d1',
  format($q$ UPDATE public.deliveries SET status = 'Entregado' WHERE order_id = %L $q$, :'o5'), true);
SELECT test.assert('ESTADOS ...y la entrega sigue Asignada', (SELECT status FROM public.deliveries WHERE order_id = :'o5') = 'Asignado');
SELECT test.run('ESTADOS update_delivery_status rechaza si el pedido no está «En curso»', 'authenticated', :'d1',
  format($q$ SELECT public.update_delivery_status(%L, 'Entregado') $q$, :'o4'), true);
SELECT test.run('ESTADOS otro domiciliario no puede cerrar una entrega ajena', 'authenticated', :'d2',
  format($q$ SELECT public.update_delivery_status(%L, 'Entregado') $q$, :'o5'), true);
SELECT test.run('ESTADOS el domiciliario asignado cierra su entrega por la función', 'authenticated', :'d1',
  format($q$ SELECT public.update_delivery_status(%L, 'Entregado') $q$, :'o5'), false);
SELECT test.assert('ESTADOS ...pedido y entrega quedan Entregado',
  (SELECT status FROM public.orders WHERE id = :'o5') = 'Entregado' AND (SELECT status FROM public.deliveries WHERE order_id = :'o5') = 'Entregado');

-- ===== orders: reglas del negocio =====
SELECT test.run('ESTADOS negocio no puede cambiar el total de un pedido a domicilio', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET total = 1 WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS negocio no puede cambiar el costo de envío de un pedido a domicilio', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET delivery_fee = 999999 WHERE id = %L $q$, :'o1'), true);
SELECT test.assert('ESTADOS ...montos intactos', (SELECT total = 11000 AND delivery_fee = 6000 FROM public.orders WHERE id = :'o1'));
SELECT test.run('ESTADOS negocio no puede marcar «Entregado» un pedido a domicilio', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'Entregado' WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS negocio no puede poner «En curso» a mano', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'En curso' WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS negocio no puede cancelar con UPDATE (debe usar cancel_order)', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'Cancelado' WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS negocio avanza Confirmado → En preparación', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'En preparación' WHERE id = %L $q$, :'o1'), false);
SELECT test.run('ESTADOS negocio avanza En preparación → Listo para recogida (por set_order_status, con motivo)', 'authenticated', :'own',
  format($q$ SELECT public.set_order_status(%L, 'Listo para recogida', 'ya está empacado') $q$, :'o1'), false);
SELECT test.run('ESTADOS negocio no puede retroceder el estado', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'En preparación' WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS negocio no puede cambiar el tipo (canal) del pedido', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET channel = 'mostrador' WHERE id = %L $q$, :'o1'), true);
SELECT test.run('ESTADOS venta de mostrador: el negocio sí puede marcar «Entregado»', 'authenticated', :'own',
  format($q$ UPDATE public.orders SET status = 'Entregado' WHERE id = %L $q$, :'o3'), false);
SELECT test.run('ESTADOS otra tienda no puede tocar el pedido', 'authenticated', :'own2',
  format($q$ UPDATE public.orders SET status = 'Confirmado' WHERE id = %L $q$, :'o2'), false);
SELECT test.assert('ESTADOS ...y no tuvo efecto (RLS)', (SELECT status FROM public.orders WHERE id = :'o2') = 'Listo para recogida');
SELECT test.run('ESTADOS set_order_status: otra tienda -> bloqueado', 'authenticated', :'own2',
  format($q$ SELECT public.set_order_status(%L, 'Confirmado') $q$, :'o2'), true);
SELECT test.run('ESTADOS set_order_status: cliente -> bloqueado', 'authenticated', :'c1',
  format($q$ SELECT public.set_order_status(%L, 'Confirmado') $q$, :'o2'), true);
SELECT test.run('ESTADOS set_order_status cancela con motivo (repone stock vía cancel_order)', 'authenticated', :'own',
  format($q$ SELECT public.set_order_status(%L, 'Cancelado', 'sin ingredientes') $q$, :'o2'), false);
SELECT test.assert('ESTADOS ...queda Cancelado con su motivo',
  (SELECT status = 'Cancelado' AND cancellation_reason = 'sin ingredientes' FROM public.orders WHERE id = :'o2'));

-- ===== orders: el cliente ya no escribe directo =====
SELECT test.run('ESTADOS cliente no crea pedidos directo', 'authenticated', :'cz',
  format($q$ INSERT INTO public.orders(customer_id, store_id, status, total, delivery_address) VALUES (%L, %L, 'Pendiente', 1, 'x') $q$, :'cz', :'s1'), true);
SELECT test.run('ESTADOS cliente no edita su pedido (sin efecto)', 'authenticated', :'cz',
  format($q$ UPDATE public.orders SET total = 1, status = 'Entregado' WHERE id = %L $q$, :'o4'), false);
SELECT test.assert('ESTADOS ...el pedido no cambió', (SELECT total = 11000 AND status = 'Listo para recogida' FROM public.orders WHERE id = :'o4'));
SELECT test.run('ESTADOS negocio no crea un pedido a nombre de otro cliente', 'authenticated', :'own',
  format($q$ INSERT INTO public.orders(customer_id, store_id, status, total, delivery_address) VALUES (%L, %L, 'Confirmado', 1, 'x') $q$, :'c1', :'s1'), true);
SELECT test.run('ESTADOS negocio registra una venta de mostrador (canal se fuerza a «mostrador»)', 'authenticated', :'own',
  format($q$ INSERT INTO public.orders(id, customer_id, store_id, status, total, channel) VALUES (%L, NULL, %L, 'Entregado', 100, 'domicilio') $q$, '00000000-0000-0000-0000-00000000fd09', :'s1'), false);
SELECT test.assert('ESTADOS ...el canal quedó «mostrador»', (SELECT channel FROM public.orders WHERE id = '00000000-0000-0000-0000-00000000fd09') = 'mostrador');
SELECT test.run('ESTADOS negocio no puede registrar una venta en la tienda de otro', 'authenticated', :'own2',
  format($q$ INSERT INTO public.orders(customer_id, store_id, status, total) VALUES (NULL, %L, 'Entregado', 1) $q$, :'s1'), true);

-- ===== historial =====
SELECT test.assert('HISTORIAL se registran los cambios de estado con su autor',
  (SELECT count(*) FROM public.order_status_history WHERE order_id = :'o1') >= 3
  AND EXISTS (SELECT 1 FROM public.order_status_history WHERE order_id = :'o1' AND to_status = 'Listo para recogida' AND reason = 'ya está empacado' AND actor_id = :'own'::uuid));
SELECT test.assert('HISTORIAL lo ve el cliente del pedido y el negocio; otro cliente no',
  test.rows_as('authenticated', :'c1', format('SELECT 1 FROM public.order_status_history WHERE order_id=%L', :'o1')) >= 3
  AND test.rows_as('authenticated', :'own', format('SELECT 1 FROM public.order_status_history WHERE order_id=%L', :'o1')) >= 3
  AND test.rows_as('authenticated', :'c2', format('SELECT 1 FROM public.order_status_history WHERE order_id=%L', :'o1')) = 0);
SELECT test.run('HISTORIAL nadie lo escribe a mano', 'authenticated', :'own',
  format($q$ INSERT INTO public.order_status_history(order_id, to_status) VALUES (%L, 'Entregado') $q$, :'o1'), true);

-- ===== order_items y stock =====
SELECT test.run('STOCK un negocio no puede meter un producto de otra tienda en su pedido', 'authenticated', :'own',
  format($q$ INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (%L, %L, 1, 1) $q$, :'o3', :'p2'), true);
SELECT test.assert('STOCK ...el stock ajeno no cambió', (SELECT stock FROM public.products WHERE id = :'p2') = 3);
SELECT test.run('STOCK no se puede vender más de lo que hay', 'authenticated', :'own',
  format($q$ INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (%L, %L, 99, 1000) $q$, :'o3', :'p1'), true);
SELECT test.run('STOCK cantidad cero -> bloqueado', 'authenticated', :'own',
  format($q$ INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (%L, %L, 0, 1000) $q$, :'o3', :'p1'), true);
SELECT test.assert('STOCK ...el stock propio sigue intacto', (SELECT stock FROM public.products WHERE id = :'p1') = 5);
SELECT test.run('STOCK venta legítima descuenta el stock', 'authenticated', :'own',
  format($q$ INSERT INTO public.order_items(order_id, product_id, quantity, price) VALUES (%L, %L, 2, 1000) $q$, :'o3', :'p1'), false);
SELECT test.assert('STOCK ...5 - 2 = 3', (SELECT stock FROM public.products WHERE id = :'p1') = 3);
SELECT test.run('STOCK el negocio no puede dejar el stock negativo a mano', 'authenticated', :'own',
  format($q$ UPDATE public.products SET stock = -1 WHERE id = %L $q$, :'p1'), true);

-- ===== restricciones y funciones =====
SELECT test.assert('RESTRICCIONES existen y están validadas',
  (SELECT count(*) FROM pg_constraint WHERE convalidated AND conname IN
     ('products_stock_non_negative','products_price_non_negative','order_items_quantity_positive','orders_status_valid','orders_channel_check','deliveries_status_valid')) = 6);
SELECT test.assert('FUNCIONES con search_path fijo', NOT EXISTS (
  SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN
    ('update_product_stock','guard_order_item_insert','log_order_status_change','set_order_status','update_delivery_status','protect_orders_write')
    AND p.proconfig IS NULL));
SELECT test.assert('TRANSICIONES a domicilio: hasta «Listo para recogida»; mostrador: hasta «Entregado»; nunca hacia atrás ni «Cancelado»',
  public.order_staff_transition_allowed('domicilio', 'Confirmado', 'Listo para recogida')
  AND NOT public.order_staff_transition_allowed('domicilio', 'Listo para recogida', 'En curso')
  AND NOT public.order_staff_transition_allowed('domicilio', 'Confirmado', 'Entregado')
  AND public.order_staff_transition_allowed('mostrador', 'Pendiente', 'Entregado')
  AND NOT public.order_staff_transition_allowed('mostrador', 'Entregado', 'Confirmado')
  AND NOT public.order_staff_transition_allowed('mostrador', 'Confirmado', 'Cancelado'));
