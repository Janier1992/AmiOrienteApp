-- =============================================================================
-- AmiOriente · Limpieza de funciones antiguas (2026-12-15)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261033_single_commission_model.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Contexto: el asesor de seguridad de Supabase marcó cuatro funciones antiguas sin «search_path» fijo
-- y algunas ejecutables sin sesión. Esta migración NO elimina nada (reversible):
--  · complete_delivery(uuid): función heredada que marcaba «Entregado» sin pasar por update_delivery_status.
--    Nada en la app la usa → se le quita el permiso de ejecución a todos los roles de la API.
--  · get_store_stats(uuid): la usa el panel del negocio → se fija search_path y se le quita el acceso sin sesión.
--  · cancel_order_and_restock(uuid): heredada pero con pruebas → solo se fija search_path.
--  · is_valid_driver_photo(text): la usan funciones de la declaración y foto del domiciliario → solo se fija search_path.
-- Cada bloque se salta solo si la función no existe (por ejemplo, en la réplica de pruebas).
-- Reversión: ver el bloque «ROLLBACK» al final.
-- =============================================================================

DO $$
BEGIN
    IF to_regprocedure('public.complete_delivery(uuid)') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION public.complete_delivery(uuid) FROM PUBLIC, anon, authenticated;
        ALTER FUNCTION public.complete_delivery(uuid) SET search_path = public;
    END IF;

    IF to_regprocedure('public.get_store_stats(uuid)') IS NOT NULL THEN
        ALTER FUNCTION public.get_store_stats(uuid) SET search_path = public;
        REVOKE ALL ON FUNCTION public.get_store_stats(uuid) FROM PUBLIC, anon;
        GRANT EXECUTE ON FUNCTION public.get_store_stats(uuid) TO authenticated;
    END IF;

    IF to_regprocedure('public.cancel_order_and_restock(uuid)') IS NOT NULL THEN
        ALTER FUNCTION public.cancel_order_and_restock(uuid) SET search_path = public;
    END IF;

    IF to_regprocedure('public.is_valid_driver_photo(text)') IS NOT NULL THEN
        ALTER FUNCTION public.is_valid_driver_photo(text) SET search_path = public;
    END IF;
END $$;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- GRANT EXECUTE ON FUNCTION public.complete_delivery(uuid) TO PUBLIC, anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.get_store_stats(uuid) TO PUBLIC, anon;
-- ALTER FUNCTION public.complete_delivery(uuid) RESET search_path;
-- ALTER FUNCTION public.get_store_stats(uuid) RESET search_path;
-- ALTER FUNCTION public.cancel_order_and_restock(uuid) RESET search_path;
-- ALTER FUNCTION public.is_valid_driver_photo(text) RESET search_path;
