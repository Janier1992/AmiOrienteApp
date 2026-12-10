-- =============================================================================
-- AmiOriente · Registro de errores: endurecimiento (2026-10-19)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261018_client_error_log.sql.
-- Idempotente. Sin BEGIN/COMMIT ni ELSE/ELSIF (el editor de Supabase no los admite).
-- =============================================================================
-- Qué corrige respecto de 20261018 (revisión de seguridad previa al piloto):
--   1. La ruta guardada podía incluir el fragmento de la URL («#access_token=…»), es
--      decir, una credencial de recuperación o confirmación de cuenta. Ahora se corta
--      en «#» además de en «?».
--   2. Cualquier visitante sin cuenta podía agotar el cupo global (1.000 por hora) y
--      dejar sin registro los errores de los usuarios reales. Ahora los errores SIN
--      sesión tienen su propio cupo (60 por hora) y el cupo global baja a 300 por hora,
--      lo que además acota el crecimiento de la tabla (peor caso: ~215.000 filas en los
--      30 días de retención, menos de 1 GB).
-- No cambia permisos: se mantiene EXECUTE para anon y authenticated (CREATE OR REPLACE
-- conserva los permisos existentes y se reafirman abajo).
-- =============================================================================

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
    -- La ruta se corta en «#» (fragmento: puede traer tokens) y en «?» (parámetros).
    v_route text := NULLIF(left(split_part(split_part(btrim(COALESCE(p_route, '')), '#', 1), '?', 1), 200), '');
    v_fingerprint text;
BEGIN
    IF v_message = '' THEN
        RETURN;
    END IF;
    v_fingerprint := md5(v_source || '|' || v_message || '|' || COALESCE(v_route, ''));

    -- Freno global: protege la base si algo (o alguien) envía errores sin parar.
    IF (SELECT count(*) FROM public.client_errors WHERE created_at > now() - interval '1 hour') >= 300 THEN
        RETURN;
    END IF;
    -- Freno para visitantes sin sesión: un cupo propio, para que no agoten el de las cuentas.
    IF v_uid IS NULL AND (SELECT count(*) FROM public.client_errors
                           WHERE user_id IS NULL AND created_at > now() - interval '1 hour') >= 60 THEN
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

-- Limpieza única: si ya se guardó alguna ruta con fragmento antes de este cambio, se corta.
UPDATE public.client_errors SET route = NULLIF(split_part(route, '#', 1), '') WHERE route LIKE '%#%';

-- Verificaciones (de una en una):
-- SELECT has_function_privilege('anon','public.log_client_error(text,text,text,text,text,text)','EXECUTE');  -- true
-- SELECT pg_get_functiondef('public.log_client_error(text,text,text,text,text,text)'::regprocedure) LIKE '%>= 60%';  -- true
-- SELECT count(*) FROM public.client_errors WHERE route LIKE '%#%';                                            -- 0
