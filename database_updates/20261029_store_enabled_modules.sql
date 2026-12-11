-- =============================================================================
-- AmiOriente · Módulos habilitados por negocio (lista permitida) (2026-10-29)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261028_admin_set_store_modules.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué cambia:
--  Hasta ahora el administrador ocultaba módulos («lista de ocultos»): lo que no ocultaba, se veía,
--  y un módulo nuevo aparecía solo en todos los negocios. Ahora el administrador HABILITA los
--  módulos que cada negocio necesita (stores.enabled_modules): solo esos aparecen en su menú, y un
--  módulo nuevo no se ve hasta que se habilita.
--   · enabled_modules NULL = negocio sin configurar (los anteriores): la app muestra el estándar de
--     su tipo menos lo que ya estaba oculto (disabled_modules). Nada cambia hasta que el administrador
--     guarde una lista.
--   · admin_set_store_enabled_modules(): solo administradores; valida las claves; guarda la lista y
--     mantiene disabled_modules = todo lo demás (compatibilidad); devuelve lo guardado.
--   · El dueño no puede cambiar enabled_modules (trigger protect_store_admin_columns).
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS enabled_modules text[];

-- Protege también la nueva columna (se conserva lo demás tal como estaba).
CREATE OR REPLACE FUNCTION public.protect_store_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
    IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin() THEN
        IF NEW.status IS DISTINCT FROM OLD.status THEN
            RAISE EXCEPTION 'Solo un administrador puede cambiar el estado de la tienda.'
                USING ERRCODE = '42501';
        END IF;
        IF NEW.disabled_modules IS DISTINCT FROM OLD.disabled_modules
           OR NEW.enabled_modules IS DISTINCT FROM OLD.enabled_modules THEN
            RAISE EXCEPTION 'Solo un administrador puede cambiar los módulos visibles de la tienda.'
                USING ERRCODE = '42501';
        END IF;
        IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
            RAISE EXCEPTION 'No se puede transferir la propiedad de la tienda.'
                USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_protect_store_admin_columns ON public.stores;
CREATE TRIGGER trg_protect_store_admin_columns
    BEFORE UPDATE ON public.stores
    FOR EACH ROW EXECUTE FUNCTION public.protect_store_admin_columns();

CREATE OR REPLACE FUNCTION public.admin_set_store_enabled_modules(p_store_id uuid, p_enabled text[])
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    -- Debe coincidir con src/config/dashboardModules.js (hay una prueba que lo vigila).
    v_permitidos constant text[] := ARRAY[
        'products', 'orders', 'pos', 'tables', 'menu', 'maintenance', 'inventory', 'harvests',
        'volume_orders', 'rooms', 'bookings', 'reception', 'guests', 'automation',
        'finanzas', 'clientes', 'descuentos', 'analiticas', 'pagos', 'envios', 'impuestos',
        'equipo', 'suscripcion'
    ];
    v_limpio  text[];
    v_invalid text[];
    v_result  text[];
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Solo un administrador puede cambiar los módulos de un negocio.' USING ERRCODE = '42501';
    END IF;

    SELECT coalesce(array_agg(DISTINCT m ORDER BY m), '{}') INTO v_limpio
      FROM unnest(coalesce(p_enabled, '{}')) AS m;

    SELECT coalesce(array_agg(m), '{}') INTO v_invalid FROM unnest(v_limpio) AS m WHERE NOT (m = ANY (v_permitidos));
    IF array_length(v_invalid, 1) > 0 THEN
        RAISE EXCEPTION 'Módulo no reconocido: %.', array_to_string(v_invalid, ', ') USING ERRCODE = '22023';
    END IF;

    UPDATE public.stores
       SET enabled_modules = v_limpio,
           disabled_modules = coalesce((SELECT array_agg(m ORDER BY m) FROM unnest(v_permitidos) AS m WHERE NOT (m = ANY (v_limpio))), '{}')
     WHERE id = p_store_id
     RETURNING enabled_modules INTO v_result;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El negocio no existe.' USING ERRCODE = 'P0002';
    END IF;
    RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_store_enabled_modules(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_store_enabled_modules(uuid, text[]) TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP FUNCTION IF EXISTS public.admin_set_store_enabled_modules(uuid, text[]);
-- ALTER TABLE public.stores DROP COLUMN IF EXISTS enabled_modules;
-- (y restaurar protect_store_admin_columns() de 20261007_security_hardening_batch2.sql, sin enabled_modules)
