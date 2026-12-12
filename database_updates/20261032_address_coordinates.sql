-- =============================================================================
-- AmiOriente · Direcciones con ubicación real (2026-12-12)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261031_delivery_photo_in_chat.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué agrega:
--  1. user_addresses.lat / lng: el punto exacto de cada dirección guardada del cliente (antes solo texto).
--     Además se quita el valor por defecto 'Rionegro' de la ciudad: ahora la ciudad es la del punto elegido.
--  2. stores.latitude / longitude: la ubicación real del negocio (antes solo texto), para el punto de
--     recogida que ve el domiciliario.
--  3. get_my_active_delivery devuelve la latitud y longitud del negocio.
-- Reglas: ambas coordenadas o ninguna, y dentro de Colombia. Las filas existentes quedan sin punto
-- (se ubican desde la app). Sin cambios de políticas: cada cliente solo ve/edita sus direcciones y el
-- negocio sigue editándose con las políticas actuales.
-- Reversión: ver el bloque «ROLLBACK» al final.
-- =============================================================================

ALTER TABLE public.user_addresses ADD COLUMN IF NOT EXISTS lat numeric;
ALTER TABLE public.user_addresses ADD COLUMN IF NOT EXISTS lng numeric;
ALTER TABLE public.user_addresses ALTER COLUMN city DROP DEFAULT;
ALTER TABLE public.user_addresses DROP CONSTRAINT IF EXISTS user_addresses_coords_check;
ALTER TABLE public.user_addresses ADD CONSTRAINT user_addresses_coords_check CHECK (
    (lat IS NULL AND lng IS NULL)
    OR (lat IS NOT NULL AND lng IS NOT NULL AND lat BETWEEN -4.3 AND 13.5 AND lng BETWEEN -79.1 AND -66.8));

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS latitude numeric;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS longitude numeric;
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_coords_check;
ALTER TABLE public.stores ADD CONSTRAINT stores_coords_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -4.3 AND 13.5 AND longitude BETWEEN -79.1 AND -66.8));

-- Entrega en curso del domiciliario: ahora incluye la ubicación real del negocio.
CREATE OR REPLACE FUNCTION public.get_my_active_delivery()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;

    SELECT to_jsonb(d) || jsonb_build_object('orders', jsonb_build_object(
               'id', o.id,
               'total', o.total,
               'status', o.status,
               'payment_method', o.payment_method,
               'delivery_address', o.delivery_address,
               'delivery_lat', o.delivery_lat,
               'delivery_lng', o.delivery_lng,
               'created_at', o.created_at,
               'stores', jsonb_build_object('name', s.name, 'address', s.address, 'contact_phone', s.contact_phone,
                                            'latitude', s.latitude, 'longitude', s.longitude),
               'order_items', COALESCE((
                   SELECT jsonb_agg(jsonb_build_object('quantity', oi.quantity, 'products', jsonb_build_object('name', p.name)))
                     FROM public.order_items oi JOIN public.products p ON p.id = oi.product_id
                    WHERE oi.order_id = o.id), '[]'::jsonb)
           ))
      INTO v_result
      FROM public.deliveries d
      JOIN public.orders o ON o.id = d.order_id
      JOIN public.stores s ON s.id = o.store_id
     WHERE d.delivery_person_id = auth.uid()
       AND d.status IN ('Asignado', 'Recogido', 'En camino')
     ORDER BY d.created_at DESC
     LIMIT 1;

    RETURN v_result;   -- NULL si no tiene entrega en curso
END;
$function$;
REVOKE ALL ON FUNCTION public.get_my_active_delivery() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_active_delivery() TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- Restaurar get_my_active_delivery sin latitude/longitude: volver a ejecutar su definición de
-- 20261025_driver_privacy_and_coupons.sql (sección 2).
-- ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_coords_check;
-- ALTER TABLE public.user_addresses DROP CONSTRAINT IF EXISTS user_addresses_coords_check;
-- (las columnas lat/lng y latitude/longitude se conservan: borrarlas elimina los puntos ya guardados)
