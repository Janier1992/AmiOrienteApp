-- Registro de errores de la app (se ejecuta sobre la base "después", a continuación de
-- test_order_chat.sql, que define test.rows_as y los usuarios).
\set cu '00000000-0000-0000-0000-0000000000c1'
\set cu2 '00000000-0000-0000-0000-0000000000c2'
\set own '00000000-0000-0000-0000-0000000000b1'
\set adm '00000000-0000-0000-0000-0000000000a1'

DELETE FROM public.client_errors;

SELECT test.assert('ERR nadie lee ni escribe la tabla directamente (anon ni authenticated)',
  NOT has_table_privilege('anon', 'public.client_errors', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.client_errors', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.client_errors', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.client_errors', 'DELETE'));
SELECT test.assert('ERR anon y authenticated pueden reportar; anon no lista ni resuelve',
  has_function_privilege('anon', 'public.log_client_error(text,text,text,text,text,text)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.log_client_error(text,text,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.admin_list_client_errors(boolean)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.resolve_client_errors(text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.purge_old_client_errors()', 'EXECUTE'));

SELECT test.run('ERR un visitante sin sesión reporta un error', 'anon', NULL,
  $q$ SELECT public.log_client_error('Fallo al cargar', 'error', '/productos?q=secreto', 'at x', '13', 'Chrome') $q$, false);
SELECT test.assert('ERR se guarda sin cuenta y la ruta pierde sus parámetros',
  (SELECT count(*) = 1 AND bool_and(user_id IS NULL) AND bool_and(route = '/productos') FROM public.client_errors));

SELECT test.run('ERR un cliente con sesión reporta un error', 'authenticated', :'cu',
  $q$ SELECT public.log_client_error('Pantalla rota', 'pantalla', '/cliente/dashboard', NULL, '13', 'Android') $q$, false);
SELECT test.assert('ERR guarda la cuenta y su rol desde el servidor (no los manda el navegador)',
  (SELECT user_id = :'cu' AND user_role = 'cliente' FROM public.client_errors WHERE message = 'Pantalla rota'));

SELECT test.run('ERR el mismo error de la misma persona en el mismo minuto', 'authenticated', :'cu',
  $q$ SELECT public.log_client_error('Pantalla rota', 'pantalla', '/cliente/dashboard', NULL, '13', 'Android') $q$, false);
SELECT test.assert('ERR se cuenta una sola vez (no llena la base con repeticiones)',
  (SELECT count(*) FROM public.client_errors WHERE message = 'Pantalla rota') = 1);
SELECT test.run('ERR otra persona con el mismo error', 'authenticated', :'cu2',
  $q$ SELECT public.log_client_error('Pantalla rota', 'pantalla', '/cliente/dashboard', NULL, '13', 'iPhone') $q$, false);
SELECT test.assert('ERR sí se registra (son dos personas afectadas)',
  (SELECT count(*) FROM public.client_errors WHERE message = 'Pantalla rota') = 2);

SELECT test.run('ERR un mensaje vacío no se guarda', 'anon', NULL,
  $q$ SELECT public.log_client_error('   ') $q$, false);
SELECT test.run('ERR un origen desconocido se guarda como «error»', 'anon', NULL,
  $q$ SELECT public.log_client_error('Origen raro', 'inventado') $q$, false);
SELECT test.assert('ERR vacío descartado y origen normalizado',
  (SELECT count(*) FROM public.client_errors WHERE btrim(message) = '') = 0
  AND (SELECT source FROM public.client_errors WHERE message = 'Origen raro') = 'error');
SELECT test.run('ERR textos enormes se recortan (no fallan)', 'anon', NULL,
  $q$ SELECT public.log_client_error(repeat('m', 2000), 'error', repeat('/r', 500), repeat('s', 9000), repeat('v', 99), repeat('u', 999)) $q$, false);
SELECT test.assert('ERR quedan dentro de los límites',
  (SELECT char_length(message) = 500 AND char_length(route) = 200 AND char_length(stack) = 4000
          AND char_length(app_version) = 40 AND char_length(user_agent) = 300
     FROM public.client_errors WHERE message LIKE 'mmm%'));

-- Freno por cuenta: 20 cada 10 minutos.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
  FOR i IN 1..30 LOOP
    PERFORM public.log_client_error('Ráfaga ' || i, 'error', '/tienda/dashboard');
  END LOOP;
END $$;
SELECT test.assert('ERR una sola cuenta no puede registrar más de 20 errores en 10 minutos',
  (SELECT count(*) FROM public.client_errors WHERE user_id = :'own') = 20);

SELECT test.run('ERR un cliente NO puede listar los errores', 'authenticated', :'cu',
  $q$ SELECT * FROM public.admin_list_client_errors(true) $q$, true);
SELECT test.run('ERR el dueño de una tienda NO puede listar los errores', 'authenticated', :'own',
  $q$ SELECT * FROM public.admin_list_client_errors(true) $q$, true);
SELECT test.run('ERR el administrador sí puede listar', 'authenticated', :'adm',
  $q$ SELECT * FROM public.admin_list_client_errors(true) $q$, false);
SELECT test.assert('ERR el listado agrupa: «Pantalla rota» = 2 apariciones de 2 personas, rol cliente',
  test.rows_as('authenticated', :'adm',
    'SELECT 1 FROM public.admin_list_client_errors(true) WHERE message = ''Pantalla rota'' AND occurrences = 2 AND affected_users = 2 AND roles = ''cliente'' AND is_open') = 1);

SELECT fingerprint AS fp FROM public.client_errors WHERE message = 'Pantalla rota' LIMIT 1 \gset
SELECT test.run('ERR un cliente NO puede resolver errores', 'authenticated', :'cu',
  format($q$ SELECT public.resolve_client_errors(%L) $q$, :'fp'), true);
SELECT test.run('ERR el administrador marca el error como resuelto', 'authenticated', :'adm',
  format($q$ SELECT public.resolve_client_errors(%L) $q$, :'fp'), false);
SELECT test.assert('ERR quedan resueltas las 2 apariciones, con responsable',
  (SELECT count(*) FROM public.client_errors WHERE fingerprint = :'fp' AND resolved_at IS NOT NULL AND resolved_by = :'adm') = 2);
SELECT test.assert('ERR resuelto: sale de los abiertos y sigue en el listado completo',
  test.rows_as('authenticated', :'adm', format('SELECT 1 FROM public.admin_list_client_errors(true) WHERE fingerprint = %L', :'fp')) = 0
  AND test.rows_as('authenticated', :'adm', format('SELECT 1 FROM public.admin_list_client_errors(false) WHERE fingerprint = %L AND NOT is_open', :'fp')) = 1);
SELECT test.run('ERR resolver de nuevo sin apariciones abiertas -> error', 'authenticated', :'adm',
  format($q$ SELECT public.resolve_client_errors(%L) $q$, :'fp'), true);

UPDATE public.client_errors SET created_at = now() - interval '31 days' WHERE message = 'Fallo al cargar';
-- La purga va en su propia sentencia: dentro de una sola consulta, los conteos verían
-- la foto de los datos tomada ANTES del borrado.
SELECT public.purge_old_client_errors() AS purgados \gset
SELECT test.assert('ERR la purga borra lo que tiene más de 30 días y conserva lo reciente',
  :purgados = 1
  AND (SELECT count(*) FROM public.client_errors WHERE message = 'Fallo al cargar') = 0
  AND (SELECT count(*) FROM public.client_errors WHERE message = 'Pantalla rota') = 2);

-- ===================== endurecimiento (20261019) =====================
DELETE FROM public.client_errors;
SELECT test.run('ERR una ruta con fragmento de tokens se guarda sin él', 'anon', NULL,
  $q$ SELECT public.log_client_error('Fallo en recuperación', 'error', '/actualizar-contrasena#access_token=eyJabc.def.ghi&type=recovery') $q$, false);
SELECT test.assert('ERR la ruta guardada no contiene «#» ni el token',
  (SELECT route = '/actualizar-contrasena' AND route NOT LIKE '%#%' AND route NOT LIKE '%access_token%'
     FROM public.client_errors WHERE message = 'Fallo en recuperación'));

DELETE FROM public.client_errors;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  FOR i IN 1..90 LOOP
    PERFORM public.log_client_error('Visitante ' || i, 'error', '/productos');
  END LOOP;
END $$;
SELECT test.assert('ERR los visitantes sin sesión no pasan de 60 errores por hora',
  (SELECT count(*) FROM public.client_errors WHERE user_id IS NULL) = 60);
SELECT test.run('ERR con el cupo de visitantes agotado, una cuenta sí puede reportar', 'authenticated', :'cu',
  $q$ SELECT public.log_client_error('Error de cuenta tras inundación', 'error', '/cliente/dashboard') $q$, false);
SELECT test.assert('ERR el error de la cuenta quedó registrado',
  (SELECT count(*) FROM public.client_errors WHERE message = 'Error de cuenta tras inundación' AND user_id = :'cu') = 1);

-- Cupo global: 300 por hora. Se llena directamente (como administrador de la base).
DELETE FROM public.client_errors;
INSERT INTO public.client_errors (user_id, source, message, fingerprint, created_at)
SELECT :'cu2', 'error', 'Relleno ' || g, md5('relleno' || g), now() - interval '30 minutes'
  FROM generate_series(1, 300) g;
SELECT test.run('ERR con 300 errores en la última hora, otro error se descarta', 'authenticated', :'cu',
  $q$ SELECT public.log_client_error('Error número 301', 'error', '/') $q$, false);
SELECT test.assert('ERR el cupo global frena (no se guardó el 301)',
  (SELECT count(*) FROM public.client_errors WHERE message = 'Error número 301') = 0
  AND (SELECT count(*) FROM public.client_errors) = 300);
DELETE FROM public.client_errors;
