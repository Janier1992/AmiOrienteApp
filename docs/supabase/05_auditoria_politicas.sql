-- =============================================================================
-- AmiOriente · Auditoría de solo lectura de la base real (Supabase → SQL Editor)
-- NO modifica nada: solo SELECT. Ejecuta cada bloque por separado y copia el
-- resultado (puedes exportarlo a CSV o pegarlo). No contiene ni imprime secretos.
-- Sirve para confirmar qué hay de verdad en producción antes de endurecer la base.
-- =============================================================================

-- 1) Políticas de las tablas críticas (¿quién puede leer/escribir qué?)
SELECT tablename, policyname, cmd, roles, qual AS using_expr, with_check
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename IN ('orders','order_items','deliveries','delivery_payouts','delivery_locations',
                     'products','stores','profiles','store_members','discounts','transactions',
                     'product_variations','user_addresses','wishlist')
 ORDER BY tablename, cmd, policyname;

-- 2) Tablas del esquema public sin RLS activado (debe salir vacío)
SELECT c.relname AS tabla
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
 ORDER BY 1;

-- 3) Triggers sobre orders, order_items, deliveries y products (incluye el de stock)
SELECT c.relname AS tabla, t.tgname AS trigger, p.proname AS funcion,
       p.prosecdef AS security_definer, pg_get_triggerdef(t.oid) AS definicion
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_proc p ON p.oid = t.tgfoid
 WHERE n.nspname = 'public' AND NOT t.tgisinternal
   AND c.relname IN ('orders','order_items','deliveries','products','profiles','stores')
 ORDER BY 1, 2;

-- 4) Código del trigger de stock (descuento al vender)
SELECT p.proname, pg_get_functiondef(p.oid) AS codigo
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND (p.proname ILIKE '%stock%' OR p.proname ILIKE '%order_item%');

-- 5) Restricciones de stock y de estados (¿está validada la de stock?)
SELECT conrelid::regclass AS tabla, conname, convalidated, pg_get_constraintdef(oid) AS definicion
  FROM pg_constraint
 WHERE contype = 'c' AND connamespace = 'public'::regnamespace
   AND conrelid::regclass::text IN ('products','orders','deliveries','delivery_payouts')
 ORDER BY 1, 2;

-- 6) Funciones SECURITY DEFINER: dueño, search_path y si anon puede ejecutarlas
SELECT p.proname AS funcion,
       pg_get_function_identity_arguments(p.oid) AS argumentos,
       p.proconfig AS configuracion,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_ejecuta,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_ejecuta
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.prosecdef
 ORDER BY 1;

-- 7) Storage: buckets (¿públicos? ¿límites de tamaño y tipo?) y sus políticas
SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY 1;
SELECT policyname, cmd, roles, qual AS using_expr, with_check
  FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' ORDER BY policyname;

-- 8) Realtime: tablas publicadas
SELECT schemaname, tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime' ORDER BY 2;

-- 9) Índices de las tablas de consulta frecuente
SELECT tablename, indexname, indexdef
  FROM pg_indexes
 WHERE schemaname = 'public'
   AND tablename IN ('orders','order_items','deliveries','delivery_payouts','products','store_members','transactions')
 ORDER BY 1, 2;

-- 10) Datos que bloquearían una restricción nueva (solo conteos, sin datos personales)
SELECT (SELECT count(*) FROM public.products WHERE stock < 0)                          AS productos_con_stock_negativo,
       (SELECT count(*) FROM public.orders WHERE status NOT IN
          ('Nuevo','Pendiente','Pendiente de pago en efectivo','Confirmado','En preparación',
           'Listo para recogida','En curso','Entregado','Cancelado'))                  AS pedidos_con_estado_no_previsto,
       (SELECT count(*) FROM public.deliveries d JOIN public.orders o ON o.id = d.order_id
         WHERE d.status = 'Entregado' AND o.status <> 'Entregado')                     AS entregas_entregadas_con_pedido_distinto;
