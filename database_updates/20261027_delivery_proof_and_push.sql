-- =============================================================================
-- AmiOriente · Foto de entrega (prueba interna) y avisos push (2026-10-27)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261026_storage_realtime_indexes.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué agrega:
--  1. Prueba de entrega: al completar, el domiciliario puede tomar una foto. Se guarda en un
--     bucket PRIVADO («delivery-proofs», carpeta <domiciliario>/<pedido>/…) y su ruta queda en
--     deliveries.proof_path. La ven el propio domiciliario y el administrador; el cliente y el
--     negocio no (es evidencia interna de la plataforma).
--  2. Avisos push (pantalla apagada): tabla push_subscriptions con los dispositivos que activaron
--     avisos. Solo se escribe con save_push_subscription / delete_push_subscription; la lectura
--     la hace únicamente la función de envío (clave de servicio), nadie desde la app.
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Foto de entrega
-- -----------------------------------------------------------------------------
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS proof_path text;
ALTER TABLE public.deliveries ADD COLUMN IF NOT EXISTS proof_taken_at timestamptz;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('delivery-proofs', 'delivery-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
   SET public = false,
       file_size_limit = 5242880,
       allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- ¿Puede el usuario subir esta ruta? Debe ser «<su id>/<pedido>/<archivo>» de una entrega suya en curso.
CREATE OR REPLACE FUNCTION public.can_upload_delivery_proof(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT CASE
        WHEN auth.uid() IS NULL THEN false
        WHEN split_part(p_path, '/', 1) <> auth.uid()::text THEN false
        WHEN split_part(p_path, '/', 2) !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN false
        WHEN split_part(p_path, '/', 3) = '' THEN false
        ELSE EXISTS (
            SELECT 1 FROM public.deliveries d
             WHERE d.order_id = split_part(p_path, '/', 2)::uuid
               AND d.delivery_person_id = auth.uid()
               AND d.status IN ('Asignado', 'Recogido', 'En camino'))
    END;
$$;
REVOKE ALL ON FUNCTION public.can_upload_delivery_proof(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_delivery_proof(text) TO authenticated;

DROP POLICY IF EXISTS "Drivers upload their delivery proofs" ON storage.objects;
DROP POLICY IF EXISTS "Drivers and admins read delivery proofs" ON storage.objects;
CREATE POLICY "Drivers upload their delivery proofs" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'delivery-proofs' AND public.can_upload_delivery_proof(name));
CREATE POLICY "Drivers and admins read delivery proofs" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'delivery-proofs'
           AND (split_part(name, '/', 1) = auth.uid()::text OR public.is_admin()));
-- Sin políticas de UPDATE/DELETE: la evidencia no se edita ni se borra desde la app.

-- Registra en la entrega la ruta de la foto ya subida.
CREATE OR REPLACE FUNCTION public.save_delivery_proof(p_order_id uuid, p_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_id  uuid;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;
    IF p_path IS NULL OR left(p_path, length(v_uid::text || '/' || p_order_id::text || '/')) <> v_uid::text || '/' || p_order_id::text || '/' THEN
        RAISE EXCEPTION 'La foto no corresponde a esta entrega.' USING ERRCODE = '42501';
    END IF;
    SELECT id INTO v_id FROM public.deliveries
     WHERE order_id = p_order_id AND delivery_person_id = v_uid FOR UPDATE;
    IF v_id IS NULL THEN
        RAISE EXCEPTION 'Esta entrega no es tuya.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.deliveries SET proof_path = p_path, proof_taken_at = now() WHERE id = v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_delivery_proof(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_delivery_proof(uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Avisos push
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint    text NOT NULL UNIQUE,
    p256dh      text NOT NULL,
    auth        text NOT NULL,
    user_agent  text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions (user_id);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
-- Sin políticas: la API no lee ni escribe la tabla; solo la función de envío (service role) y las RPC de abajo.

-- Un teléfono compartido pasa de un usuario a otro: el último en activar los avisos se queda con ellos.
CREATE OR REPLACE FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;
    IF coalesce(length(p_endpoint), 0) NOT BETWEEN 20 AND 2000 OR p_endpoint !~ '^https://'
       OR coalesce(length(p_p256dh), 0) NOT BETWEEN 10 AND 300 OR coalesce(length(p_auth), 0) NOT BETWEEN 10 AND 100 THEN
        RAISE EXCEPTION 'Suscripción de avisos inválida.' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    VALUES (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
    ON CONFLICT (endpoint) DO UPDATE
       SET user_id = auth.uid(), p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
           user_agent = EXCLUDED.user_agent, updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.save_push_subscription(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_push_subscription(text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_push_subscription(p_endpoint text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint AND user_id = auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.delete_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(text) TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP FUNCTION IF EXISTS public.delete_push_subscription(text);
-- DROP FUNCTION IF EXISTS public.save_push_subscription(text, text, text, text);
-- DROP TABLE IF EXISTS public.push_subscriptions;
-- DROP FUNCTION IF EXISTS public.save_delivery_proof(uuid, text);
-- DROP POLICY IF EXISTS "Drivers upload their delivery proofs" ON storage.objects;
-- DROP POLICY IF EXISTS "Drivers and admins read delivery proofs" ON storage.objects;
-- DROP FUNCTION IF EXISTS public.can_upload_delivery_proof(text);
-- (el bucket delivery-proofs y las columnas proof_* se conservan: borrarlos elimina evidencia)
