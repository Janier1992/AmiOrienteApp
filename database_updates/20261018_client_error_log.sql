-- =============================================================================
-- AmiOriente · Registro de errores de la app (2026-10-18)
-- Ejecutar en Supabase → SQL Editor. Idempotente (se puede ejecutar más de una vez).
-- Sin BEGIN/COMMIT ni ELSE/ELSIF: el editor de Supabase no los admite o los parte.
-- =============================================================================
-- Para qué: durante el piloto, enterarse de los fallos que ven los usuarios ANTES de
-- que llamen a quejarse, sin contratar un servicio externo. La app envía cada error
-- inesperado con log_client_error() y el administrador los ve agrupados en su panel.
--
-- · client_errors: un registro por error. Nadie la lee ni la escribe directamente
--   (RLS activa y sin políticas); todo pasa por las funciones de abajo.
-- · log_client_error(): la llama la app (con o sin sesión). Recorta los textos, quita
--   los parámetros de la ruta y tiene frenos contra abuso: el mismo error de la misma
--   persona se cuenta una vez por minuto, máximo 20 por persona cada 10 minutos y
--   1.000 en total por hora. Si un freno actúa, descarta en silencio.
-- · admin_list_client_errors() / resolve_client_errors(): solo administrador.
-- · purge_old_client_errors(): borra lo que tenga más de 30 días (pg_cron diario).
--
-- Datos personales: guarda el id de la cuenta (para poder contactar y ayudar) y el
-- navegador; los mensajes se recortan en la app quitando correos y números largos.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.client_errors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    user_role text,
    source text NOT NULL DEFAULT 'error' CHECK (source IN ('error', 'promesa', 'pantalla')),
    message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
    route text CHECK (route IS NULL OR char_length(route) <= 200),
    stack text CHECK (stack IS NULL OR char_length(stack) <= 4000),
    app_version text CHECK (app_version IS NULL OR char_length(app_version) <= 40),
    user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 300),
    fingerprint text NOT NULL,
    resolved_at timestamptz,
    resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS client_errors_created_at_idx ON public.client_errors (created_at DESC);
CREATE INDEX IF NOT EXISTS client_errors_fingerprint_idx ON public.client_errors (fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS client_errors_user_idx ON public.client_errors (user_id, created_at DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_errors FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.log_client_error(
    p_message text,
    p_source text DEFAULT 'error',
    p_route text DEFAULT NULL,
    p_stack text DEFAULT NULL,
    p_app_version text DEFAULT NULL,
    p_user_agent text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_message text := left(btrim(COALESCE(p_message, '')), 500);
    v_source text := COALESCE((SELECT s FROM unnest(ARRAY['error', 'promesa', 'pantalla']) s WHERE s = p_source), 'error');
    v_route text := NULLIF(left(split_part(btrim(COALESCE(p_route, '')), '?', 1), 200), '');
    v_fingerprint text;
BEGIN
    IF v_message = '' THEN
        RETURN;
    END IF;
    v_fingerprint := md5(v_source || '|' || v_message || '|' || COALESCE(v_route, ''));

    -- Freno global: protege la base si algo (o alguien) envía errores sin parar.
    IF (SELECT count(*) FROM public.client_errors WHERE created_at > now() - interval '1 hour') >= 1000 THEN
        RETURN;
    END IF;
    -- Freno por cuenta.
    IF v_uid IS NOT NULL AND (SELECT count(*) FROM public.client_errors
                               WHERE user_id = v_uid AND created_at > now() - interval '10 minutes') >= 20 THEN
        RETURN;
    END IF;
    -- El mismo error de la misma persona en el último minuto ya está registrado.
    IF EXISTS (SELECT 1 FROM public.client_errors
                WHERE fingerprint = v_fingerprint AND user_id IS NOT DISTINCT FROM v_uid
                  AND created_at > now() - interval '1 minute') THEN
        RETURN;
    END IF;

    INSERT INTO public.client_errors (user_id, user_role, source, message, route, stack, app_version, user_agent, fingerprint)
    VALUES (
        v_uid,
        (SELECT p.role FROM public.profiles p WHERE p.id = v_uid),
        v_source,
        v_message,
        v_route,
        NULLIF(left(COALESCE(p_stack, ''), 4000), ''),
        NULLIF(left(btrim(COALESCE(p_app_version, '')), 40), ''),
        NULLIF(left(btrim(COALESCE(p_user_agent, '')), 300), ''),
        v_fingerprint
    );
END;
$function$;
REVOKE ALL ON FUNCTION public.log_client_error(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_client_error(text, text, text, text, text, text) TO anon, authenticated;

-- Errores agrupados (mismo origen, mensaje y ruta) para el Panel de Administración.
CREATE OR REPLACE FUNCTION public.admin_list_client_errors(p_only_open boolean DEFAULT true)
RETURNS TABLE (
    fingerprint text,
    source text,
    message text,
    route text,
    occurrences bigint,
    affected_users bigint,
    anonymous_occurrences bigint,
    roles text,
    first_seen timestamptz,
    last_seen timestamptz,
    last_stack text,
    last_app_version text,
    last_user_agent text,
    is_open boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Solo el administrador puede ver los errores.' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT e.fingerprint,
           min(e.source),
           min(e.message),
           min(e.route),
           count(*),
           count(DISTINCT e.user_id),
           count(*) FILTER (WHERE e.user_id IS NULL),
           string_agg(DISTINCT e.user_role, ', '),
           min(e.created_at),
           max(e.created_at),
           (array_agg(e.stack ORDER BY e.created_at DESC))[1],
           (array_agg(e.app_version ORDER BY e.created_at DESC))[1],
           (array_agg(e.user_agent ORDER BY e.created_at DESC))[1],
           bool_or(e.resolved_at IS NULL)
      FROM public.client_errors e
     WHERE (NOT p_only_open) OR e.resolved_at IS NULL
     GROUP BY e.fingerprint
     ORDER BY bool_or(e.resolved_at IS NULL) DESC, max(e.created_at) DESC
     LIMIT 100;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_list_client_errors(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_client_errors(boolean) TO authenticated;

-- Marca como resueltas todas las apariciones abiertas de un error. Devuelve cuántas.
-- Si el error vuelve a ocurrir después, reaparece como abierto.
CREATE OR REPLACE FUNCTION public.resolve_client_errors(p_fingerprint text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_count integer;
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Solo el administrador puede resolver errores.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.client_errors
       SET resolved_at = now(), resolved_by = auth.uid()
     WHERE fingerprint = p_fingerprint AND resolved_at IS NULL;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count = 0 THEN
        RAISE EXCEPTION 'No hay errores abiertos con ese identificador.' USING ERRCODE = 'P0002';
    END IF;
    RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.resolve_client_errors(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_client_errors(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_old_client_errors()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_count integer;
BEGIN
    DELETE FROM public.client_errors WHERE created_at < now() - interval '30 days';
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.purge_old_client_errors() FROM PUBLIC, anon, authenticated;

-- Borrado diario automático, si la extensión pg_cron está disponible (Supabase: Database → Extensions).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        RAISE NOTICE 'pg_cron no está activa: habilítala y vuelve a ejecutar este script para programar el borrado a los 30 días.';
        RETURN;
    END IF;
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'purge-client-errors';
    PERFORM cron.schedule('purge-client-errors', '45 7 * * *', 'SELECT public.purge_old_client_errors()');
END $$;

-- Verificaciones (de una en una):
-- SELECT has_table_privilege('anon','public.client_errors','SELECT');                           -- false
-- SELECT has_function_privilege('anon','public.log_client_error(text,text,text,text,text,text)','EXECUTE');  -- true
-- SELECT has_function_privilege('anon','public.admin_list_client_errors(boolean)','EXECUTE');   -- false
-- SELECT jobname, schedule FROM cron.job WHERE jobname='purge-client-errors';                  -- 1 fila (si pg_cron está activa)
