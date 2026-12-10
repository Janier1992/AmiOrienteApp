-- create_order endurecido (migración 20261024). Solo base "después".
\set cu  '00000000-0000-0000-0000-00000000ac01'
\set cu2 '00000000-0000-0000-0000-00000000ac02'
\set own '00000000-0000-0000-0000-0000000000b1'
\set own2 '00000000-0000-0000-0000-00000000ac03'
\set pa  '00000000-0000-0000-0000-00000000ac11'
\set pb  '00000000-0000-0000-0000-00000000ac12'
\set px  '00000000-0000-0000-0000-00000000ac13'

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 (:'cu', 'co1@t.co', '{"role":"cliente"}'), (:'cu2', 'co2@t.co', '{"role":"cliente"}'),
 (:'own2', 'co3@t.co', '{"role":"tienda","store_name":"Tienda CO","service_category":"Restaurante","category":"Restaurante","address":"Calle 7"}');
SELECT id AS sa FROM public.stores WHERE owner_id = :'own' \gset
SELECT id AS sb FROM public.stores WHERE owner_id = :'own2' \gset
INSERT INTO public.products(id, store_id, name, price, stock) VALUES
 (:'pa', :'sa', 'Plato A', 10000, 10), (:'pb', :'sa', 'Plato B', 5000, 2), (:'px', :'sb', 'Plato X', 7000, 5);

-- Permisos
SELECT test.assert('PEDIDO anon no puede ejecutar create_order',
  NOT has_function_privilege('anon', 'public.create_order(uuid,jsonb,text,text,text,text,uuid,numeric,numeric,text)', 'EXECUTE'));
SELECT test.assert('PEDIDO queda una sola versión de create_order (sin firma antigua)',
  (SELECT count(*) FROM pg_proc WHERE proname = 'create_order' AND pronamespace = 'public'::regnamespace) = 1);
SELECT test.run('PEDIDO sin sesión -> bloqueado', 'authenticated', NULL,
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3') $q$, :'sa', :'pa'), true);

-- Camino feliz
SELECT test.run('PEDIDO cliente crea un pedido válido (con ubicación en Marinilla)', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":2}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', 'tocar el timbre', NULL, NULL, 6.17, -75.34, 'k-1') $q$, :'sa', :'pa'), false);
SELECT test.assert('PEDIDO total = 2×10000 + servicio 2000 + envío 4000 y queda a domicilio pendiente de pago',
  (SELECT total = 26000 AND subtotal = 20000 AND status = 'Pendiente de pago en efectivo' AND channel = 'domicilio'
          AND delivery_lat = 6.17 AND delivery_lng = -75.34 FROM public.orders WHERE customer_id = :'cu' AND client_key = 'k-1'));
SELECT test.assert('PEDIDO el stock bajó 10 → 8', (SELECT stock FROM public.products WHERE id = :'pa') = 8);

-- Reintento con la misma clave: no duplica ni descuenta de nuevo
SELECT test.run('PEDIDO reintento con la misma clave devuelve el mismo pedido', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":2}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, NULL, NULL, NULL, NULL, 'k-1') $q$, :'sa', :'pa'), false);
SELECT test.assert('PEDIDO ...sigue habiendo un solo pedido y el stock no volvió a bajar',
  (SELECT count(*) FROM public.orders WHERE customer_id = :'cu' AND client_key = 'k-1') = 1
  AND (SELECT stock FROM public.products WHERE id = :'pa') = 8);
SELECT test.run('PEDIDO otro cliente puede usar la misma clave sin chocar', 'authenticated', :'cu2',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Carrera 4 # 5-6', 'efectivo', NULL, NULL, NULL, NULL, NULL, 'k-1') $q$, :'sa', :'pa'), false);

-- Validaciones
UPDATE public.stores SET status = 'suspended' WHERE id = :'sb';   -- como administrador de la base
SELECT test.run('PEDIDO tienda suspendida -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3') $q$, :'sb', :'px'), true);
UPDATE public.stores SET status = 'active' WHERE id = :'sb';
SELECT test.run('PEDIDO método de pago no soportado -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'tarjeta') $q$, :'sa', :'pa'), true);
SELECT test.run('PEDIDO dirección demasiado corta -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'ab') $q$, :'sa', :'pa'), true);
SELECT test.run('PEDIDO notas de más de 500 caracteres -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', repeat('x', 501)) $q$, :'sa', :'pa'), true);
SELECT test.run('PEDIDO solo latitud (sin longitud) -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, NULL, NULL, 6.17, NULL) $q$, :'sa', :'pa'), true);
SELECT test.run('PEDIDO ubicación fuera de Colombia -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, NULL, NULL, 40.4, -3.7) $q$, :'sa', :'pa'), true);
SELECT test.run('PEDIDO cantidad 0, decimal o enorme -> rechazado', 'authenticated', :'cu', format($q$ DO $d$ BEGIN
    BEGIN PERFORM public.create_order(%L, '[{"product_id":"%s","quantity":0}]'::jsonb, 'Calle 1 # 2-3'); RAISE EXCEPTION 'cero pasó'; EXCEPTION WHEN raise_exception THEN IF SQLERRM = 'cero pasó' THEN RAISE; END IF; END;
    BEGIN PERFORM public.create_order(%L, '[{"product_id":"%s","quantity":1.5}]'::jsonb, 'Calle 1 # 2-3'); RAISE EXCEPTION 'decimal pasó'; EXCEPTION WHEN raise_exception THEN IF SQLERRM = 'decimal pasó' THEN RAISE; END IF; END;
    PERFORM public.create_order(%L, '[{"product_id":"%s","quantity":5000}]'::jsonb, 'Calle 1 # 2-3');
  END $d$ $q$, :'sa', :'pa', :'sa', :'pa', :'sa', :'pa'), true);
SELECT test.run('PEDIDO producto de otra tienda -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3') $q$, :'sa', :'px'), true);
SELECT test.run('PEDIDO más unidades que el stock -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":3}]'::jsonb, 'Calle 1 # 2-3') $q$, :'sa', :'pb'), true);
SELECT test.run('PEDIDO el mismo producto repetido suma antes de validar el stock (1+2 > 2) -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1},{"product_id":"%s","quantity":2}]'::jsonb, 'Calle 1 # 2-3') $q$, :'sa', :'pb', :'pb'), true);
SELECT test.assert('PEDIDO los rechazos no descontaron stock', (SELECT stock FROM public.products WHERE id = :'pb') = 2);
SELECT test.run('PEDIDO el mismo producto repetido dentro del stock se suma en una línea', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1},{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, NULL, NULL, NULL, NULL, 'k-dup') $q$, :'sa', :'pb', :'pb'), false);
SELECT test.assert('PEDIDO ...queda 1 línea de 2 unidades y el stock en 0',
  (SELECT count(*) = 1 AND max(quantity) = 2 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id WHERE o.client_key = 'k-dup' AND o.customer_id = :'cu')
  AND (SELECT stock FROM public.products WHERE id = :'pb') = 0);
SELECT test.run('PEDIDO lista de productos vacía -> rechazado', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[]'::jsonb, 'Calle 1 # 2-3') $q$, :'sa'), true);
SELECT test.run('PEDIDO tarifa de envío de otra tienda -> rechazado', 'authenticated', :'cu', format($q$ DO $d$
  DECLARE v_rate uuid; v_zone uuid;
  BEGIN
    INSERT INTO public.shipping_zones(store_id, name) VALUES (%L, 'Zona B') RETURNING id INTO v_zone;
    INSERT INTO public.shipping_rates(zone_id, name, price) VALUES (v_zone, 'Tarifa B', 9999) RETURNING id INTO v_rate;
    PERFORM public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, NULL, v_rate);
  END $d$ $q$, :'sb', :'sa', :'pa'), true);
SELECT test.run('PEDIDO cupón válido: descuento y total correctos', 'authenticated', :'cu', format($q$ DO $d$
  DECLARE v_o public.orders;
  BEGIN
    INSERT INTO public.discounts(store_id, code, discount_type, value, expires_at) VALUES (%L, 'PROMO10', 'percentage', 10, now() + interval '1 day');
    v_o := public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, 'promo10', NULL, NULL, NULL, 'k-cup');
    IF v_o.discount_amount <> 1000 OR v_o.total <> 15000 THEN RAISE EXCEPTION 'total/descuento inesperado: % / %', v_o.discount_amount, v_o.total; END IF;
  END $d$ $q$, :'sa', :'sa', :'pa'), false);
SELECT test.run('PEDIDO cupón inexistente -> rechazado y sin pedido', 'authenticated', :'cu',
  format($q$ SELECT public.create_order(%L, '[{"product_id":"%s","quantity":1}]'::jsonb, 'Calle 1 # 2-3', 'efectivo', NULL, 'NOEXISTE', NULL, NULL, NULL, 'k-bad') $q$, :'sa', :'pa'), true);
SELECT test.assert('PEDIDO ...no se creó ningún pedido con esa clave', NOT EXISTS (SELECT 1 FROM public.orders WHERE client_key = 'k-bad'));
SELECT test.assert('PEDIDO el historial registra el estado inicial',
  EXISTS (SELECT 1 FROM public.order_status_history h JOIN public.orders o ON o.id = h.order_id
           WHERE o.client_key = 'k-1' AND o.customer_id = :'cu' AND h.from_status IS NULL AND h.to_status = 'Pendiente de pago en efectivo'));
