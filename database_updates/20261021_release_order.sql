-- =============================================================================
-- AmiOriente · El domiciliario puede devolver un pedido «En curso» (2026-12-10)
-- Ejecutar en Supabase → SQL Editor. Idempotente y transaccional.
-- =============================================================================
-- Problema: una vez aceptado, el domiciliario no podía soltar el pedido (si se dañaba la moto,
-- no podía llegar, etc.) y solo se resolvía con intervención técnica.
--
-- Qué hace:
--  · release_order(pedido, motivo, ya_recogido): solo el domiciliario asignado (o un administrador)
--    y solo con el pedido «En curso». Quita al domiciliario de la entrega y devuelve el pedido al negocio:
--      - si NO lo había recogido  -> «Listo para recogida» (otro domiciliario lo puede tomar);
--      - si YA lo había recogido  -> «En preparación» (el negocio lo marca «Listo» otra vez cuando
--        tenga el producto de vuelta; así ningún otro domiciliario va por un pedido que no está).
--  · Guarda quién lo devolvió y por qué en delivery_releases (lo ven el negocio, el propio domiciliario
--    y administración).
--  · Borra los mensajes del chat de esa asignación (el nuevo domiciliario no ve lo hablado con el
--    anterior), salvo que la conversación esté reportada, y borra la ubicación del domiciliario.
-- Requiere las migraciones del chat (20261015) y de la ubicación (20261017).
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.delivery_releases (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id           uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    delivery_person_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    reason             text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 300),
    picked_up          boolean NOT NULL DEFAULT false,
    created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS delivery_releases_order_idx ON public.delivery_releases (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS delivery_releases_driver_idx ON public.delivery_releases (delivery_person_id, created_at DESC);

ALTER TABLE public.delivery_releases ENABLE ROW LEVEL SECURITY;

-- Nadie escribe directo: solo la función de abajo (SECURITY DEFINER).
REVOKE ALL ON public.delivery_releases FROM anon, authenticated;
GRANT SELECT ON public.delivery_releases TO authenticated;

DROP POLICY IF EXISTS "Driver reads own releases" ON public.delivery_releases;
CREATE POLICY "Driver reads own releases" ON public.delivery_releases
    FOR SELECT USING (delivery_person_id = auth.uid());

DROP POLICY IF EXISTS "Store reads releases of its orders" ON public.delivery_releases;
CREATE POLICY "Store reads releases of its orders" ON public.delivery_releases
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.orders o JOIN public.stores s ON s.id = o.store_id
                 WHERE o.id = delivery_releases.order_id
                   AND (s.owner_id = auth.uid() OR public.is_store_member(s.id, auth.uid())))
    );

DROP POLICY IF EXISTS "Admins read releases" ON public.delivery_releases;
CREATE POLICY "Admins read releases" ON public.delivery_releases
    FOR SELECT USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.release_order(p_order_id uuid, p_reason text, p_picked_up boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid      uuid := auth.uid();
    v_reason   text := btrim(COALESCE(p_reason, ''));
    v_order    public.orders%ROWTYPE;
    v_delivery public.deliveries%ROWTYPE;
    v_picked   boolean;
    v_new      text;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;
    IF char_length(v_reason) < 3 THEN
        RAISE EXCEPTION 'Cuéntanos por qué no puedes entregar el pedido.' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_reason) > 300 THEN
        RAISE EXCEPTION 'El motivo es demasiado largo (máximo 300 caracteres).' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido no existe.' USING ERRCODE = 'P0002';
    END IF;
    SELECT * INTO v_delivery FROM public.deliveries WHERE order_id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Este pedido no tiene una entrega asignada.' USING ERRCODE = 'P0002';
    END IF;
    IF v_delivery.delivery_person_id IS DISTINCT FROM v_uid AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Esta entrega no es tuya.' USING ERRCODE = '42501';
    END IF;
    IF v_order.status <> 'En curso' OR v_delivery.status = 'Entregado' THEN
        RAISE EXCEPTION 'Solo se puede devolver un pedido que va en curso.' USING ERRCODE = 'P0001';
    END IF;

    v_picked := COALESCE(p_picked_up, false) OR v_delivery.status IN ('Recogido', 'En camino');
    v_new := CASE WHEN v_picked THEN 'En preparación' ELSE 'Listo para recogida' END;

    INSERT INTO public.delivery_releases (order_id, delivery_person_id, reason, picked_up)
    VALUES (p_order_id, v_delivery.delivery_person_id, v_reason, v_picked);

    -- El nuevo domiciliario no debe ver lo hablado con el anterior (salvo conversaciones reportadas).
    DELETE FROM public.order_messages m
     WHERE m.order_id = p_order_id
       AND NOT EXISTS (SELECT 1 FROM public.order_chat_reports r WHERE r.order_id = p_order_id);

    UPDATE public.deliveries
       SET delivery_person_id = NULL, status = 'Buscando', picked_up_at = NULL
     WHERE id = v_delivery.id;

    UPDATE public.orders SET status = v_new, updated_at = now() WHERE id = p_order_id;

    DELETE FROM public.delivery_locations l
     WHERE l.delivery_person_id = v_delivery.delivery_person_id
       AND NOT EXISTS (SELECT 1 FROM public.deliveries d2 JOIN public.orders o2 ON o2.id = d2.order_id
                        WHERE d2.delivery_person_id = l.delivery_person_id AND o2.status = 'En curso');

    RETURN v_new;
END;
$function$;
REVOKE ALL ON FUNCTION public.release_order(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_order(uuid, text, boolean) TO authenticated;

COMMIT;

-- Verificaciones (de una en una):
-- SELECT has_function_privilege('anon','public.release_order(uuid,text,boolean)','EXECUTE');          -- false
-- SELECT to_regclass('public.delivery_releases') IS NOT NULL;                                         -- true
