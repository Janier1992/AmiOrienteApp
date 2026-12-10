-- =============================================================================
-- AmiOriente · Máquina de estados y cierre de escrituras directas (2026-10-23)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261022_admin_delete_account.sql.
-- Haz una copia de seguridad antes (Database → Backups). Idempotente.
-- Sin BEGIN/COMMIT: el editor de Supabase no los admite en bloque.
-- =============================================================================
-- Qué corrige (auditoría de la base real, 2026-12):
--  1. deliveries: un domiciliario podía insertar/actualizar su entrega directo
--     (p. ej. UPDATE status='Entregado'), lo que dispara el pago del 70 % del envío
--     sin entrega real. Ahora la tabla es de solo lectura para la API: todo pasa por
--     accept_order, update_delivery_status y release_order.
--  2. orders: el cliente podía crear pedidos con total libre y editar cualquier columna
--     de su pedido; el negocio podía cambiar montos y saltar estados. Ahora el cliente
--     solo crea con create_order y cancela con cancel_order; el negocio solo avanza el
--     estado por transiciones válidas (nueva set_order_status) y no toca los montos de
--     un pedido a domicilio.
--  3. Pedido «a domicilio» vs «mostrador» (punto de venta, mesas, hotel): nueva columna
--     orders.channel. Solo en mostrador el negocio puede marcar «Entregado».
--  4. order_items: el producto debe ser de la tienda del pedido y alcanzar el stock
--     (antes un negocio podía restar stock de otro y dejarlo negativo).
--  5. Historial de cambios de estado (order_status_history).
--  6. Restricciones (CHECK) de stock, precios, cantidades y estados.
--  7. search_path fijo en funciones SECURITY DEFINER que no lo tenían.
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Canal del pedido
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS channel text;
UPDATE public.orders
   SET channel = CASE WHEN customer_id IS NULL OR left(btrim(coalesce(delivery_address, '')), 1) = '{'
                      THEN 'mostrador' ELSE 'domicilio' END
 WHERE channel IS NULL;
ALTER TABLE public.orders ALTER COLUMN channel SET DEFAULT 'domicilio';
ALTER TABLE public.orders ALTER COLUMN channel SET NOT NULL;

-- -----------------------------------------------------------------------------
-- 1. Reglas de transición (una sola fuente de verdad, reutilizada por trigger y RPC)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.order_status_rank(p_status text)
RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path TO 'public'
AS $$
    SELECT CASE p_status
        WHEN 'Nuevo' THEN 0 WHEN 'Pendiente' THEN 0 WHEN 'Pendiente de pago en efectivo' THEN 0
        WHEN 'Confirmado' THEN 1 WHEN 'En preparación' THEN 2 WHEN 'Listo para recogida' THEN 3
        WHEN 'En curso' THEN 4 WHEN 'Entregado' THEN 5
    END;
$$;

-- ¿Puede el NEGOCIO pasar el pedido de un estado a otro por la API?
--  · Solo hacia adelante.
--  · A domicilio: hasta «Listo para recogida». «En curso» y «Entregado» los marca el
--    domiciliario (accept_order / update_delivery_status). «Cancelado» solo con cancel_order.
--  · Mostrador (punto de venta, mesas, hotel): también «En curso» y «Entregado».
CREATE OR REPLACE FUNCTION public.order_staff_transition_allowed(p_channel text, p_from text, p_to text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
    v_from integer := public.order_status_rank(p_from);
    v_to   integer := public.order_status_rank(p_to);
BEGIN
    IF p_from IS NOT DISTINCT FROM p_to THEN RETURN true; END IF;
    IF v_from IS NULL OR v_to IS NULL OR v_to <= v_from THEN RETURN false; END IF;
    IF p_channel = 'mostrador' THEN
        RETURN v_to BETWEEN 1 AND 5;
    END IF;
    RETURN v_to BETWEEN 1 AND 3;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Historial de cambios de estado
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_status_history (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    from_status text,
    to_status   text NOT NULL,
    actor_id    uuid,
    reason      text,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_status_history_order_idx ON public.order_status_history (order_id, created_at);
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_status_history FROM anon, authenticated;
GRANT SELECT ON public.order_status_history TO authenticated;
DROP POLICY IF EXISTS "Participants read order history" ON public.order_status_history;
CREATE POLICY "Participants read order history" ON public.order_status_history
    FOR SELECT TO authenticated USING (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.orders o
                    WHERE o.id = order_status_history.order_id
                      AND (o.customer_id = auth.uid() OR public.can_manage_store(o.store_id)))
    );

CREATE OR REPLACE FUNCTION public.log_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_id)
        VALUES (NEW.id, NULL, NEW.status, auth.uid());
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_id, reason)
        VALUES (NEW.id, OLD.status, NEW.status, auth.uid(),
                NULLIF(left(coalesce(current_setting('app.status_reason', true), ''), 300), ''));
    END IF;
    RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.log_order_status_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_log_order_status_change ON public.orders;
CREATE TRIGGER trg_log_order_status_change
    AFTER INSERT OR UPDATE OF status ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.log_order_status_change();

-- -----------------------------------------------------------------------------
-- 3. orders: nadie escribe directo salvo el negocio, y solo por reglas
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Customers can create orders" ON public.orders;                      -- crea create_order
DROP POLICY IF EXISTS "Store owners and customers can update order status" ON public.orders; -- cancela cancel_order

CREATE OR REPLACE FUNCTION public.protect_orders_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    -- Las funciones del servidor (SECURITY DEFINER), el editor SQL y el administrador no se limitan aquí.
    IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin() THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Por la API solo el negocio crea pedidos directos: ventas de mostrador / mesas / hotel.
        IF v_uid IS NULL OR NOT public.can_manage_store(NEW.store_id) THEN
            RAISE EXCEPTION 'Los pedidos de clientes se crean desde el carrito.' USING ERRCODE = '42501';
        END IF;
        IF NEW.customer_id IS NOT NULL AND NEW.customer_id <> v_uid THEN
            RAISE EXCEPTION 'No puedes crear un pedido a nombre de otra persona.' USING ERRCODE = '42501';
        END IF;
        IF public.order_status_rank(NEW.status) IS NULL THEN
            RAISE EXCEPTION 'Estado inicial no válido para una venta de mostrador.' USING ERRCODE = '42501';
        END IF;
        NEW.channel := 'mostrador';
        RETURN NEW;
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.store_id IS DISTINCT FROM OLD.store_id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.channel IS DISTINCT FROM OLD.channel THEN
        RAISE EXCEPTION 'No se puede cambiar la tienda, el cliente ni el tipo de un pedido.' USING ERRCODE = '42501';
    END IF;

    IF v_uid IS NULL OR NOT public.can_manage_store(OLD.store_id) THEN
        RAISE EXCEPTION 'No tienes permiso para modificar este pedido.' USING ERRCODE = '42501';
    END IF;

    -- En un pedido a domicilio el negocio solo puede cambiar el estado (los montos y la dirección son del cliente).
    IF OLD.channel = 'domicilio'
       AND (to_jsonb(NEW) - 'status' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'updated_at') THEN
        RAISE EXCEPTION 'En un pedido a domicilio solo se puede cambiar el estado.' USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND NOT public.order_staff_transition_allowed(OLD.channel, OLD.status, NEW.status) THEN
        RAISE EXCEPTION 'No se puede pasar el pedido de «%» a «%». Usa el flujo de entrega o cancela el pedido.', OLD.status, NEW.status
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_protect_orders_write ON public.orders;
CREATE TRIGGER trg_protect_orders_write
    BEFORE INSERT OR UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.protect_orders_write();

-- Cambio de estado del negocio con motivo e historial; «Cancelado» pasa por cancel_order (repone stock).
CREATE OR REPLACE FUNCTION public.set_order_status(p_order_id uuid, p_status text, p_reason text DEFAULT NULL)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid   uuid := auth.uid();
    v_order public.orders%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido no existe.' USING ERRCODE = 'P0002';
    END IF;
    IF NOT (public.can_manage_store(v_order.store_id) OR public.is_admin()) THEN
        RAISE EXCEPTION 'No tienes permiso para modificar este pedido.' USING ERRCODE = '42501';
    END IF;

    IF p_status = 'Cancelado' THEN
        PERFORM public.cancel_order(p_order_id, p_reason);
    ELSE
        IF NOT public.order_staff_transition_allowed(v_order.channel, v_order.status, p_status) THEN
            RAISE EXCEPTION 'No se puede pasar el pedido de «%» a «%».', v_order.status, p_status USING ERRCODE = 'P0001';
        END IF;
        PERFORM set_config('app.status_reason', coalesce(p_reason, ''), true);
        UPDATE public.orders SET status = p_status, updated_at = now() WHERE id = p_order_id;
    END IF;

    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
    RETURN v_order;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_order_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_order_status(uuid, text, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. deliveries: solo lectura por la API; escriben accept_order / update_delivery_status / release_order
-- -----------------------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT policyname FROM pg_policies
              WHERE schemaname = 'public' AND tablename = 'deliveries' AND cmd <> 'SELECT'
    LOOP
        EXECUTE format('DROP POLICY %I ON public.deliveries', r.policyname);
    END LOOP;
END $$;
REVOKE INSERT, UPDATE, DELETE ON public.deliveries FROM anon, authenticated;

-- El domiciliario solo avanza una entrega de un pedido que esté realmente «En curso».
CREATE OR REPLACE FUNCTION public.update_delivery_status(p_order_id uuid, p_status text)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid      uuid := auth.uid();
    v_delivery public.deliveries%ROWTYPE;
    v_order_status text;
    v_rank_old integer;
    v_rank_new integer;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión.' USING ERRCODE = '42501';
    END IF;

    v_rank_new := CASE p_status WHEN 'Asignado' THEN 1 WHEN 'Recogido' THEN 2
                                WHEN 'En camino' THEN 3 WHEN 'Entregado' THEN 4 END;
    IF v_rank_new IS NULL THEN
        RAISE EXCEPTION 'Estado de entrega inválido: %.', p_status;
    END IF;

    SELECT status INTO v_order_status FROM public.orders WHERE id = p_order_id FOR UPDATE;
    SELECT * INTO v_delivery FROM public.deliveries WHERE order_id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Este pedido no tiene una entrega asignada.' USING ERRCODE = 'P0002';
    END IF;
    IF v_delivery.delivery_person_id IS DISTINCT FROM v_uid AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Esta entrega no es tuya.' USING ERRCODE = '42501';
    END IF;
    IF v_order_status IS DISTINCT FROM 'En curso' THEN
        RAISE EXCEPTION 'El pedido no está en curso (estado actual: %).', coalesce(v_order_status, 'desconocido') USING ERRCODE = 'P0001';
    END IF;

    v_rank_old := CASE v_delivery.status WHEN 'Asignado' THEN 1 WHEN 'Recogido' THEN 2
                                         WHEN 'En camino' THEN 3 WHEN 'Entregado' THEN 4 ELSE 0 END;
    IF v_rank_old = 4 THEN
        RAISE EXCEPTION 'Esta entrega ya fue completada.' USING ERRCODE = 'P0001';
    END IF;
    IF v_rank_new <= v_rank_old THEN
        RAISE EXCEPTION 'No se puede volver a un estado anterior de la entrega.' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.deliveries
       SET status = p_status,
           picked_up_at = CASE WHEN v_rank_new >= 2 THEN COALESCE(picked_up_at, now()) ELSE picked_up_at END,
           delivered_at = CASE WHEN v_rank_new = 4 THEN now() ELSE delivered_at END
     WHERE id = v_delivery.id
     RETURNING * INTO v_delivery;

    IF v_rank_new = 4 THEN
        UPDATE public.orders SET status = 'Entregado', updated_at = now() WHERE id = p_order_id;
    END IF;

    RETURN v_delivery;
END;
$function$;
REVOKE ALL ON FUNCTION public.update_delivery_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_delivery_status(uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. order_items: producto de la misma tienda y con existencias
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_order_item_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_order_store   uuid;
    v_product_store uuid;
BEGIN
    SELECT store_id INTO v_order_store FROM public.orders WHERE id = NEW.order_id;
    SELECT store_id INTO v_product_store FROM public.products WHERE id = NEW.product_id;
    IF v_order_store IS NULL OR v_product_store IS NULL OR v_order_store <> v_product_store THEN
        RAISE EXCEPTION 'El producto no pertenece a la tienda de este pedido.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_order_item_insert() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_order_item_insert ON public.order_items;
CREATE TRIGGER trg_guard_order_item_insert
    BEFORE INSERT ON public.order_items
    FOR EACH ROW EXECUTE FUNCTION public.guard_order_item_insert();

CREATE OR REPLACE FUNCTION public.update_product_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    UPDATE public.products
       SET stock = stock - NEW.quantity
     WHERE id = NEW.product_id AND stock >= NEW.quantity;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No hay stock suficiente de este producto.' USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 6. Restricciones (se aplican a lo nuevo; se validan lo existente si no hay datos que las incumplan)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    c record;
BEGIN
    FOR c IN SELECT * FROM (VALUES
        ('products',    'products_stock_non_negative', 'CHECK (stock >= 0)'),
        ('products',    'products_price_non_negative', 'CHECK (price >= 0)'),
        ('order_items', 'order_items_quantity_positive', 'CHECK (quantity > 0)'),
        ('orders',      'orders_channel_check', 'CHECK (channel IN (''domicilio'', ''mostrador''))'),
        ('orders',      'orders_status_valid', 'CHECK (status IN (''Nuevo'', ''Pendiente'', ''Pendiente de pago en efectivo'', ''Confirmado'', ''En preparación'', ''Listo para recogida'', ''En curso'', ''Entregado'', ''Cancelado''))'),
        ('deliveries',  'deliveries_status_valid', 'CHECK (status IN (''Buscando'', ''Asignado'', ''Recogido'', ''En camino'', ''Entregado''))')
    ) AS t(tbl, name, def)
    LOOP
        IF to_regclass('public.' || c.tbl) IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = c.name AND conrelid = ('public.' || c.tbl)::regclass) THEN
            EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I %s NOT VALID', c.tbl, c.name, c.def);
        END IF;
        BEGIN
            EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', c.tbl, c.name);
        EXCEPTION WHEN check_violation THEN
            RAISE NOTICE 'La restricción % rige para lo nuevo, pero hay filas antiguas que no la cumplen; corrígelas y vuelve a ejecutar.', c.name;
        END;
    END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 7. search_path fijo en funciones SECURITY DEFINER antiguas
-- -----------------------------------------------------------------------------
DO $$
DECLARE s text;
BEGIN
    FOREACH s IN ARRAY ARRAY[
        'public.handle_delivery_completed()', 'public.setup_new_store()',
        'public.add_owner_to_store_members()', 'public.create_basic_subscription_for_new_store()',
        'public.is_store_member(uuid,uuid)', 'public.is_store_admin(uuid,uuid)']
    LOOP
        IF to_regprocedure(s) IS NOT NULL THEN
            EXECUTE format('ALTER FUNCTION %s SET search_path TO ''public''', s);
        END IF;
    END LOOP;
END $$;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP TRIGGER IF EXISTS trg_log_order_status_change ON public.orders;
-- DROP TRIGGER IF EXISTS trg_guard_order_item_insert ON public.order_items;
-- ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_stock_non_negative, DROP CONSTRAINT IF EXISTS products_price_non_negative;
-- ALTER TABLE public.order_items DROP CONSTRAINT IF EXISTS order_items_quantity_positive;
-- ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_valid, DROP CONSTRAINT IF EXISTS orders_channel_check;
-- ALTER TABLE public.deliveries DROP CONSTRAINT IF EXISTS deliveries_status_valid;
-- GRANT INSERT, UPDATE, DELETE ON public.deliveries TO authenticated;
-- CREATE POLICY "Delivery personnel can create their own deliveries" ON public.deliveries FOR INSERT
--   WITH CHECK (delivery_person_id = auth.uid() AND (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'domiciliario');
-- CREATE POLICY "Delivery personnel can accept a delivery" ON public.deliveries FOR UPDATE
--   USING (status = 'Buscando' AND auth.uid() = delivery_person_id);
-- CREATE POLICY "Delivery personnel can update their assigned delivery status" ON public.deliveries FOR UPDATE
--   USING (auth.uid() = delivery_person_id);
-- CREATE POLICY "Customers can create orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = customer_id);
-- CREATE POLICY "Store owners and customers can update order status" ON public.orders FOR UPDATE
--   USING (auth.uid() = customer_id OR auth.uid() = (SELECT owner_id FROM public.stores WHERE id = orders.store_id));
-- (protect_orders_write, update_product_stock y update_delivery_status: restaurar desde
--  20261009_teams_plans_commissions.sql, la definición anterior de la base y 20261008_delivery_status_rpc.sql.)
