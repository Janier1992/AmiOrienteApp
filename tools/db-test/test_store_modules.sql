-- Módulos visibles por negocio (migración 20261028). Solo base "después".
\set own  '00000000-0000-0000-0000-0000000000b1'
\set adm  '00000000-0000-0000-0000-0000000000a1'
\set cu   '00000000-0000-0000-0000-00000000c0b3'
SELECT id AS sm FROM public.stores WHERE owner_id = :'own' \gset
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (:'cu', 'sm-c@t.co', '{"role":"cliente"}');

SELECT test.assert('MOD anon no ejecuta admin_set_store_modules', NOT has_function_privilege('anon', 'public.admin_set_store_modules(uuid,text[])', 'EXECUTE'));
SELECT test.run('MOD un administrador oculta módulos de un negocio', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_modules(%L, ARRAY['finanzas','clientes','envios']) $q$, :'sm'), false);
SELECT test.assert('MOD quedan guardados (ordenados y sin repetir)',
  (SELECT disabled_modules FROM public.stores WHERE id = :'sm') = ARRAY['clientes','envios','finanzas']);
SELECT test.run('MOD el administrador los vuelve a mostrar todos', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_modules(%L, '{}') $q$, :'sm'), false);
SELECT test.assert('MOD la lista queda vacía', (SELECT disabled_modules FROM public.stores WHERE id = :'sm') = '{}');
SELECT test.run('MOD el dueño no cambia sus propios módulos', 'authenticated', :'own',
  format($q$ SELECT public.admin_set_store_modules(%L, ARRAY['finanzas']) $q$, :'sm'), true);
SELECT test.run('MOD un cliente tampoco', 'authenticated', :'cu',
  format($q$ SELECT public.admin_set_store_modules(%L, ARRAY['finanzas']) $q$, :'sm'), true);
SELECT test.run('MOD una clave desconocida se rechaza (no oculta nada)', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_modules(%L, ARRAY['finanzas','inventado']) $q$, :'sm'), true);
SELECT test.run('MOD «configuracion» no se puede ocultar', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_modules(%L, ARRAY['configuracion']) $q$, :'sm'), true);
SELECT test.run('MOD un negocio inexistente da error', 'authenticated', :'adm',
  $q$ SELECT public.admin_set_store_modules('00000000-0000-0000-0000-00000000dead', ARRAY['finanzas']) $q$, true);
SELECT test.assert('MOD nada quedó oculto tras los intentos rechazados', (SELECT disabled_modules FROM public.stores WHERE id = :'sm') = '{}');

-- ===== lista habilitada (migración 20261029) =====
SELECT test.assert('ENAB anon no ejecuta admin_set_store_enabled_modules', NOT has_function_privilege('anon', 'public.admin_set_store_enabled_modules(uuid,text[])', 'EXECUTE'));
SELECT test.assert('ENAB un negocio sin configurar tiene enabled_modules NULL', (SELECT enabled_modules IS NULL FROM public.stores WHERE id = :'sm'));
SELECT test.run('ENAB el administrador habilita solo algunos módulos', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_enabled_modules(%L, ARRAY['pos','orders','products','finanzas']) $q$, :'sm'), false);
SELECT test.assert('ENAB queda la lista habilitada (ordenada)',
  (SELECT enabled_modules FROM public.stores WHERE id = :'sm') = ARRAY['finanzas','orders','pos','products']);
SELECT test.assert('ENAB y los ocultos son todo lo demás (compatibilidad)',
  (SELECT 'tables' = ANY (disabled_modules) AND 'clientes' = ANY (disabled_modules) AND NOT ('pos' = ANY (disabled_modules)) AND NOT ('finanzas' = ANY (disabled_modules)) FROM public.stores WHERE id = :'sm'));
SELECT test.run('ENAB el dueño no cambia su lista a mano', 'authenticated', :'own',
  format($q$ UPDATE public.stores SET enabled_modules = ARRAY['pos','tables','menu'] WHERE id = %L $q$, :'sm'), true);
SELECT test.run('ENAB el dueño tampoco con la función', 'authenticated', :'own',
  format($q$ SELECT public.admin_set_store_enabled_modules(%L, ARRAY['pos']) $q$, :'sm'), true);
SELECT test.run('ENAB una clave desconocida se rechaza', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_enabled_modules(%L, ARRAY['pos','inventado']) $q$, :'sm'), true);
SELECT test.assert('ENAB lo rechazado no cambió nada',
  (SELECT enabled_modules FROM public.stores WHERE id = :'sm') = ARRAY['finanzas','orders','pos','products']);
SELECT test.run('ENAB el administrador deja un negocio sin módulos opcionales', 'authenticated', :'adm',
  format($q$ SELECT public.admin_set_store_enabled_modules(%L, '{}') $q$, :'sm'), false);
SELECT test.assert('ENAB lista vacía guardada (no NULL)', (SELECT enabled_modules = '{}' FROM public.stores WHERE id = :'sm'));
