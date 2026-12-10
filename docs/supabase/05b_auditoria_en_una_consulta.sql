-- =============================================================================
-- AmiOriente · Auditoría de solo lectura, TODO EN UNA SOLA CONSULTA
-- El SQL Editor de Supabase solo muestra el resultado de la última consulta; esta
-- devuelve una única celda (JSON) con todo. Cópiala completa y pégala en el chat.
-- Solo SELECT. No incluye secretos ni datos de personas.
-- =============================================================================
SELECT jsonb_pretty(jsonb_build_object(
  'politicas', (SELECT coalesce(jsonb_agg(jsonb_build_object('t', tablename, 'p', policyname, 'cmd', cmd, 'roles', roles::text, 'using', qual, 'check', with_check) ORDER BY tablename, cmd, policyname), '[]')
                  FROM pg_policies
                 WHERE schemaname = 'public'
                   AND tablename IN ('orders','order_items','deliveries','delivery_payouts','delivery_locations',
                                     'products','stores','profiles','store_members','discounts','product_variations')),
  'tablas_sin_rls', (SELECT coalesce(jsonb_agg(c.relname), '[]')
                       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity),
  'triggers', (SELECT coalesce(jsonb_agg(jsonb_build_object('t', c.relname, 'trg', t.tgname, 'fn', p.proname, 'def_', p.prosecdef)), '[]')
                 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
                 JOIN pg_proc p ON p.oid = t.tgfoid
                WHERE n.nspname = 'public' AND NOT t.tgisinternal
                  AND c.relname IN ('orders','order_items','deliveries','products','profiles','stores')),
  'codigo_stock', (SELECT coalesce(jsonb_agg(jsonb_build_object('fn', p.proname, 'codigo', pg_get_functiondef(p.oid))), '[]')
                     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = 'public' AND (p.proname ILIKE '%stock%' OR p.proname ILIKE '%order_item%')),
  'restricciones', (SELECT coalesce(jsonb_agg(jsonb_build_object('t', conrelid::regclass::text, 'c', conname, 'valida', convalidated, 'def', pg_get_constraintdef(oid))), '[]')
                      FROM pg_constraint
                     WHERE contype = 'c' AND connamespace = 'public'::regnamespace
                       AND conrelid::regclass::text IN ('products','orders','deliveries','delivery_payouts')),
  'funciones_definer_sin_search_path_o_con_anon', (SELECT coalesce(jsonb_agg(jsonb_build_object('fn', p.proname, 'args', pg_get_function_identity_arguments(p.oid), 'cfg', p.proconfig, 'anon', has_function_privilege('anon', p.oid, 'EXECUTE'))), '[]')
                      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.prosecdef
                       AND (p.proconfig IS NULL OR has_function_privilege('anon', p.oid, 'EXECUTE'))),
  'buckets', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'public', public, 'limite', file_size_limit, 'tipos', allowed_mime_types)), '[]') FROM storage.buckets),
  'politicas_storage', (SELECT coalesce(jsonb_agg(jsonb_build_object('p', policyname, 'cmd', cmd, 'roles', roles::text, 'using', qual, 'check', with_check)), '[]')
                          FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'),
  'realtime', (SELECT coalesce(jsonb_agg(tablename ORDER BY tablename), '[]') FROM pg_publication_tables WHERE pubname = 'supabase_realtime'),
  'indices', (SELECT coalesce(jsonb_agg(jsonb_build_object('t', tablename, 'i', indexname)), '[]')
                FROM pg_indexes
               WHERE schemaname = 'public'
                 AND tablename IN ('orders','order_items','deliveries','delivery_payouts','products','store_members','transactions'))
)) AS auditoria;
