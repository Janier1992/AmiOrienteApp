-- =============================================================================
-- AmiOriente · Foto de entrega en el chat + detalle de una entrega del historial (2026-12-12)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261029_store_enabled_modules.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué agrega:
--  1. La foto de la entrega aparece en el chat del pedido: order_messages.image_path y la función
--     post_delivery_photo_message (solo el domiciliario asignado, con el pedido «En curso» y la foto
--     ya registrada). El cliente del pedido puede leer ESA foto del bucket privado delivery-proofs
--     (antes era solo del domiciliario y del administrador).
--  2. get_my_delivery_detail(p_order_id): el domiciliario abre una entrega ya «Entregado» de su
--     historial y ve todo lo realizado (negocio, dirección, productos, pago, tiempos, ganancia, foto).
--     No incluye el teléfono del cliente.
-- Reversión: ver el bloque «ROLLBACK» al final.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Mensajes con imagen
-- -----------------------------------------------------------------------------
ALTER TABLE public.order_messages ADD COLUMN IF NOT EXISTS image_path text;

-- El CHECK original (body de 1 a 500 caracteres) sigue valiendo para texto; se reemplaza por uno
-- equivalente que además admite el mensaje de foto.
DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT conname FROM pg_constraint
              WHERE conrelid = 'public.order_messages'::regclass AND contype = 'c'
                AND pg_get_constraintdef(oid) ILIKE '%char_length(body)%'
                AND conname <> 'order_messages_content_check'
    LOOP
        EXECUTE format('ALTER TABLE public.order_messages DROP CONSTRAINT %I', r.conname);
    END LOOP;
END $$;
ALTER TABLE public.order_messages DROP CONSTRAINT IF EXISTS order_messages_content_check;
ALTER TABLE public.order_messages ADD CONSTRAINT order_messages_content_check
    CHECK (char_length(body) BETWEEN 1 AND 500);

-- ¿Puede el usuario actual leer este archivo de delivery-proofs? Domiciliario (su carpeta),
-- administrador, o el cliente del pedido al que pertenece la foto registrada.
CREATE OR REPLACE FUNCTION public.can_read_delivery_proof(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
    SELECT auth.uid() IS NOT NULL AND (
        split_part(p_path, '/', 1) = auth.uid()::text
        OR public.is_admin()
        OR EXISTS (SELECT 1 FROM public.deliveries d JOIN public.orders o ON o.id = d.order_id
                    WHERE d.proof_path = p_path AND o.customer_id = auth.uid())
    );
$$;
REVOKE ALL ON FUNCTION public.can_read_delivery_proof(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_delivery_proof(text) TO authenticated;

DROP POLICY IF EXISTS "Drivers and admins read delivery proofs" ON storage.objects;
DROP POLICY IF EXISTS "Participants read delivery proofs" ON storage.objects;
CREATE POLICY "Participants read delivery proofs" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'delivery-proofs' AND public.can_read_delivery_proof(name));

-- Publica en el chat la foto ya registrada de la entrega. Idempotente: no duplica el mensaje.
CREATE OR REPLACE FUNCTION public.post_delivery_photo_message(p_order_id uuid)
RETURNS public.order_messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_uid   uuid := auth.uid();
    v_del   public.deliveries%ROWTYPE;
    v_order public.orders%ROWTYPE;
    v_row   public.order_messages;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_del FROM public.deliveries WHERE order_id = p_order_id AND delivery_person_id = v_uid;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Esta entrega no es tuya.' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
    IF v_order.status <> 'En curso' THEN
        RAISE EXCEPTION 'La foto se publica mientras el pedido va en camino.' USING ERRCODE = 'P0001';
    END IF;
    IF v_del.proof_path IS NULL THEN
        RAISE EXCEPTION 'Primero guarda la foto de la entrega.' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_row FROM public.order_messages
     WHERE order_id = p_order_id AND sender_id = v_uid AND image_path = v_del.proof_path LIMIT 1;
    IF FOUND THEN
        RETURN v_row;
    END IF;

    INSERT INTO public.order_messages (order_id, sender_id, sender_role, body, image_path)
    VALUES (p_order_id, v_uid, 'domiciliario', 'Foto de la entrega', v_del.proof_path)
    RETURNING * INTO v_row;
    RETURN v_row;
END;
$$;
REVOKE ALL ON FUNCTION public.post_delivery_photo_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_delivery_photo_message(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Detalle de una entrega completada (para el historial del domiciliario)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_delivery_detail(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_result jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;

    -- Los tiempos se leen con to_jsonb(d) para no depender de qué columnas de tiempo existan.
    SELECT jsonb_build_object(
               'order_id', o.id,
               'status', d.status,
               'store_name', s.name,
               'delivery_address', d.delivery_address,
               'pickup_address', d.pickup_address,
               'total', o.total,
               'delivery_fee', o.delivery_fee,
               'payment_method', o.payment_method,
               'ordered_at', o.created_at,
               'assigned_at', to_jsonb(d) -> 'assigned_at',
               'picked_up_at', to_jsonb(d) -> 'picked_up_at',
               'delivered_at', to_jsonb(d) -> 'delivered_at',
               'proof_path', d.proof_path,
               'proof_taken_at', d.proof_taken_at,
               'items', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', p.name, 'quantity', oi.quantity, 'price', oi.price) ORDER BY p.name)
                                    FROM public.order_items oi JOIN public.products p ON p.id = oi.product_id
                                   WHERE oi.order_id = o.id), '[]'::jsonb),
               'payout', (SELECT jsonb_build_object('amount', dp.amount, 'status', dp.status, 'paid_at', dp.paid_at)
                            FROM public.delivery_payouts dp WHERE dp.delivery_id = d.id))
      INTO v_result
      FROM public.deliveries d
      JOIN public.orders o ON o.id = d.order_id
      JOIN public.stores s ON s.id = o.store_id
     WHERE d.order_id = p_order_id
       AND d.delivery_person_id = v_uid
       AND d.status = 'Entregado';

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'No encontramos esa entrega entre las que completaste.' USING ERRCODE = 'P0002';
    END IF;
    RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_delivery_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_delivery_detail(uuid) TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP FUNCTION IF EXISTS public.get_my_delivery_detail(uuid);
-- DROP FUNCTION IF EXISTS public.post_delivery_photo_message(uuid);
-- DROP POLICY IF EXISTS "Participants read delivery proofs" ON storage.objects;
-- CREATE POLICY "Drivers and admins read delivery proofs" ON storage.objects
--     FOR SELECT TO authenticated
--     USING (bucket_id = 'delivery-proofs' AND (split_part(name, '/', 1) = auth.uid()::text OR public.is_admin()));
-- DROP FUNCTION IF EXISTS public.can_read_delivery_proof(text);
-- (la columna order_messages.image_path y el CHECK nuevo se conservan; los mensajes con foto siguen siendo válidos)
