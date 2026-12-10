-- =============================================================================
-- AmiOriente · Imágenes (Storage), avisos en vivo e índices (2026-10-26)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261025_driver_privacy_and_coupons.sql.
-- Haz una copia de seguridad antes (Database → Backups). Idempotente.
-- Sin BEGIN/COMMIT: el editor de Supabase no los admite en bloque.
-- =============================================================================
-- Qué corrige (auditoría de la base real, 2026-12):
--  1. Subir imágenes: la política de Storage comparaba la primera carpeta del archivo con
--     «el id de LA tienda del usuario» usando una subconsulta de una sola fila. Resultado:
--       · el logo (que se guardaba en logos/…) nunca se podía subir;
--       · un dueño con 2 o más negocios no podía subir ninguna imagen (error de subconsulta);
--       · el equipo del negocio («editor») tampoco podía.
--     Ahora puede escribir en la carpeta de un negocio quien puede administrarlo (dueño o
--     equipo), y solo en esa carpeta. La app guarda todo bajo «<id del negocio>/…».
--  2. El bucket product-images no tenía límite de tamaño ni de tipo: se fija en 5 MB y
--     JPEG / PNG / WebP (la app comprime las fotos del celular antes de subirlas).
--  3. Avisos en vivo: la app escucha deliveries y user_notifications, pero esas tablas no
--     estaban publicadas en Realtime (los eventos nunca llegaban).
--  4. Índices para las consultas más frecuentes (pedidos por estado y por negocio, equipo,
--     movimientos, productos de un pedido).
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ¿Puede el usuario administrar el negocio cuya carpeta es la primera del archivo?
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_manage_store_folder(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT CASE
        WHEN split_part(p_path, '/', 1) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
             AND position('/' in p_path) > 0                          -- exige carpeta/archivo
        THEN public.can_manage_store(split_part(p_path, '/', 1)::uuid)
        ELSE false
    END;
$$;
REVOKE ALL ON FUNCTION public.can_manage_store_folder(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_store_folder(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Políticas de Storage del bucket product-images
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authenticated store owners to upload images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated store owners to update their images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated store owners to delete their images" ON storage.objects;
DROP POLICY IF EXISTS "Store staff can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Store staff can update their images" ON storage.objects;
DROP POLICY IF EXISTS "Store staff can delete their images" ON storage.objects;

CREATE POLICY "Store staff can upload images" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'product-images' AND public.can_manage_store_folder(name));
CREATE POLICY "Store staff can update their images" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'product-images' AND public.can_manage_store_folder(name))
    WITH CHECK (bucket_id = 'product-images' AND public.can_manage_store_folder(name));
CREATE POLICY "Store staff can delete their images" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'product-images' AND public.can_manage_store_folder(name));
-- (la lectura pública «Allow public read access to product images» se conserva tal cual)

-- -----------------------------------------------------------------------------
-- 3. Límites del bucket (rigen para lo que se suba de ahora en adelante)
-- -----------------------------------------------------------------------------
UPDATE storage.buckets
   SET file_size_limit = 5242880,                                   -- 5 MB
       allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
 WHERE id = 'product-images';

-- -----------------------------------------------------------------------------
-- 4. Realtime: tablas que la app escucha y no estaban publicadas
-- -----------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH t IN ARRAY ARRAY['deliveries', 'user_notifications']
        LOOP
            IF to_regclass('public.' || t) IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
                                WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
            END IF;
        END LOOP;
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Índices
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_store_status_created ON public.orders (store_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items (product_id);
CREATE INDEX IF NOT EXISTS idx_store_members_user_id ON public.store_members (user_id);
DO $$
BEGIN
    IF to_regclass('public.transactions') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'store_id') THEN
            CREATE INDEX IF NOT EXISTS idx_transactions_store_id ON public.transactions (store_id);
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'order_id') THEN
            CREATE INDEX IF NOT EXISTS idx_transactions_order_id ON public.transactions (order_id);
        END IF;
    END IF;
END $$;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP POLICY IF EXISTS "Store staff can upload images" ON storage.objects;
-- DROP POLICY IF EXISTS "Store staff can update their images" ON storage.objects;
-- DROP POLICY IF EXISTS "Store staff can delete their images" ON storage.objects;
-- CREATE POLICY "Allow authenticated store owners to upload images" ON storage.objects FOR INSERT TO authenticated
--   WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = (SELECT stores.id::text FROM stores WHERE stores.owner_id = auth.uid()));
-- CREATE POLICY "Allow authenticated store owners to update their images" ON storage.objects FOR UPDATE TO authenticated
--   USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = (SELECT stores.id::text FROM stores WHERE stores.owner_id = auth.uid()));
-- CREATE POLICY "Allow authenticated store owners to delete their images" ON storage.objects FOR DELETE TO authenticated
--   USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = (SELECT stores.id::text FROM stores WHERE stores.owner_id = auth.uid()));
-- UPDATE storage.buckets SET file_size_limit = NULL, allowed_mime_types = NULL WHERE id = 'product-images';
-- DROP FUNCTION IF EXISTS public.can_manage_store_folder(text);
-- ALTER PUBLICATION supabase_realtime DROP TABLE public.deliveries, public.user_notifications;
-- DROP INDEX IF EXISTS idx_orders_status, idx_orders_store_status_created, idx_order_items_product_id, idx_store_members_user_id, idx_transactions_store_id, idx_transactions_order_id;
