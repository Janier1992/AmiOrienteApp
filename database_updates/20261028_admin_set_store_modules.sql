-- =============================================================================
-- AmiOriente · Módulos visibles por negocio, guardados por función (2026-10-28)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261027_delivery_proof_and_push.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué corrige:
--  El portal de administración guardaba los módulos con un UPDATE directo sobre «stores».
--  Si la política de la base no lo dejaba pasar, el cambio se perdía y el negocio seguía
--  viendo todo su menú. Ahora el administrador guarda con admin_set_store_modules():
--    · solo un administrador puede usarla;
--    · rechaza claves de módulo desconocidas (un error de escritura no oculta nada por accidente);
--    · devuelve la lista realmente guardada, para que el portal la confirme.
--  Resumen, Configuración y Soporte nunca se pueden ocultar (no están en la lista permitida).
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

-- Por si en esta base aún no existía la columna (migración 20261004).
ALTER TABLE public.stores
    ADD COLUMN IF NOT EXISTS disabled_modules text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.admin_set_store_modules(p_store_id uuid, p_disabled text[])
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
      FROM unnest(coalesce(p_disabled, '{}')) AS m;

    SELECT coalesce(array_agg(m), '{}') INTO v_invalid FROM unnest(v_limpio) AS m WHERE NOT (m = ANY (v_permitidos));
    IF array_length(v_invalid, 1) > 0 THEN
        RAISE EXCEPTION 'Módulo no reconocido: %.', array_to_string(v_invalid, ', ') USING ERRCODE = '22023';
    END IF;

    UPDATE public.stores SET disabled_modules = v_limpio WHERE id = p_store_id
     RETURNING disabled_modules INTO v_result;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El negocio no existe.' USING ERRCODE = 'P0002';
    END IF;
    RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_store_modules(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_store_modules(uuid, text[]) TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP FUNCTION IF EXISTS public.admin_set_store_modules(uuid, text[]);
