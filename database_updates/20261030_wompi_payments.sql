-- =============================================================================
-- AmiOriente · Pago en línea con Wompi (2026-10-30)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261029_store_enabled_modules.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué agrega:
--  1. Método de pago «wompi» en create_order: el pedido nace en el estado «Esperando pago» y
--     reserva el stock. Mientras no se pague, SOLO lo ve su cliente (y un administrador): el negocio
--     y los domiciliarios no (política RESTRICTIVE sobre orders). Esto también aplica a Realtime.
--  2. Tabla order_payments: un registro por intento de pago (referencia única, monto en centavos).
--     La API no la escribe; solo lee el cliente dueño del pedido y los administradores.
--  3. wompi_register_payment() y wompi_apply_transaction(): las usan SOLO las funciones de borde con la
--     clave de servicio. El monto SIEMPRE se calcula y se compara en la base (nunca lo manda el cliente);
--     aprobar es idempotente; si el pago llega cuando el pedido ya se canceló se marca needs_refund
--     para devolver el dinero desde el panel de Wompi.
--  4. cancel_stale_unpaid_orders(): cancela y repone stock de los pedidos «Esperando pago» de más de
--     30 minutos (pg_cron cada 5 minutos).
--  5. cancel_order() deja que el cliente cancele un pedido «Esperando pago».
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS paid_at timestamptz;

-- Nuevo estado permitido (rank NULL en order_status_rank: el negocio no puede moverlo por la API).
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_valid;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_valid CHECK (status IN (
    'Nuevo', 'Pendiente', 'Pendiente de pago en efectivo', 'Esperando pago', 'Confirmado',
    'En preparación', 'Listo para recogida', 'En curso', 'Entregado', 'Cancelado'));

-- -----------------------------------------------------------------------------
-- 1. Pagos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_payments (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id              uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    provider              text NOT NULL DEFAULT 'wompi',
    reference             text NOT NULL UNIQUE,
    amount_in_cents       bigint NOT NULL CHECK (amount_in_cents > 0),
    currency              text NOT NULL DEFAULT 'COP',
    status                text NOT NULL DEFAULT 'PENDING'
                          CHECK (status IN ('PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR')),
    provider_transaction_id text,
    payment_method_type   text,
    needs_refund          boolean NOT NULL DEFAULT false,
    note                  text,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_order_payments_order ON public.order_payments (order_id);
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_payments FROM anon, authenticated;
GRANT SELECT ON public.order_payments TO authenticated;
DROP POLICY IF EXISTS "Customer and admin read payments" ON public.order_payments;
CREATE POLICY "Customer and admin read payments" ON public.order_payments
    FOR SELECT TO authenticated USING (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_payments.order_id AND o.customer_id = auth.uid())
    );

-- Un pedido sin pagar solo lo ve su cliente o un administrador.
DROP POLICY IF EXISTS "Hide unpaid online orders" ON public.orders;
CREATE POLICY "Hide unpaid online orders" ON public.orders
    AS RESTRICTIVE FOR SELECT
    USING (status <> 'Esperando pago' OR customer_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 2. Funciones que solo usa el servidor (clave de servicio)
-- -----------------------------------------------------------------------------
-- Registra un intento de pago. El monto lo calcula la base a partir del total del pedido.
CREATE OR REPLACE FUNCTION public.wompi_register_payment(p_order_id uuid, p_reference text, p_customer_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_order public.orders%ROWTYPE;
    v_cents bigint;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido no existe.' USING ERRCODE = 'P0002';
    END IF;
    IF v_order.customer_id IS DISTINCT FROM p_customer_id THEN
        RAISE EXCEPTION 'Este pedido no es tuyo.' USING ERRCODE = '42501';
    END IF;
    IF v_order.payment_method <> 'wompi' OR v_order.status <> 'Esperando pago' THEN
        RAISE EXCEPTION 'Este pedido no está esperando un pago en línea.' USING ERRCODE = 'P0001';
    END IF;
    IF coalesce(length(p_reference), 0) NOT BETWEEN 8 AND 64 THEN
        RAISE EXCEPTION 'Referencia de pago inválida.' USING ERRCODE = '22023';
    END IF;
    v_cents := round(v_order.total * 100)::bigint;
    IF v_cents <= 0 THEN
        RAISE EXCEPTION 'El total del pedido no es válido para un pago en línea.' USING ERRCODE = 'P0001';
    END IF;
    INSERT INTO public.order_payments (order_id, reference, amount_in_cents)
    VALUES (p_order_id, p_reference, v_cents)
    ON CONFLICT (reference) DO NOTHING;
    RETURN v_cents;
END;
$$;
REVOKE ALL ON FUNCTION public.wompi_register_payment(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wompi_register_payment(uuid, text, uuid) TO service_role;

-- Aplica el resultado de una transacción de Wompi (webhook o conciliación). Idempotente.
-- Devuelve: APPROVED | DECLINED | PENDING | MISMATCH | UNKNOWN
CREATE OR REPLACE FUNCTION public.wompi_apply_transaction(
    p_reference text, p_transaction_id text, p_status text,
    p_amount_cents bigint, p_currency text, p_method text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_pay   public.order_payments%ROWTYPE;
    v_order public.orders%ROWTYPE;
    v_st    text := upper(btrim(coalesce(p_status, '')));
BEGIN
    SELECT * INTO v_pay FROM public.order_payments WHERE reference = p_reference FOR UPDATE;
    IF NOT FOUND THEN
        RETURN 'UNKNOWN';
    END IF;

    -- El monto y la moneda deben ser exactamente los registrados por la base.
    IF p_amount_cents IS DISTINCT FROM v_pay.amount_in_cents OR upper(coalesce(p_currency, '')) <> v_pay.currency THEN
        UPDATE public.order_payments
           SET status = CASE WHEN status = 'APPROVED' THEN status ELSE 'ERROR' END,
               note = left('Monto o moneda no coinciden: ' || coalesce(p_amount_cents::text, '?') || ' ' || coalesce(p_currency, '?'), 300),
               needs_refund = needs_refund OR (v_st = 'APPROVED'),
               updated_at = now()
         WHERE id = v_pay.id;
        RETURN 'MISMATCH';
    END IF;

    IF v_pay.status = 'APPROVED' THEN
        RETURN 'APPROVED';                      -- ya procesado (evento repetido)
    END IF;

    IF v_st = 'APPROVED' THEN
        SELECT * INTO v_order FROM public.orders WHERE id = v_pay.order_id FOR UPDATE;
        UPDATE public.order_payments
           SET status = 'APPROVED', provider_transaction_id = p_transaction_id,
               payment_method_type = p_method, updated_at = now(),
               needs_refund = (v_order.status IS DISTINCT FROM 'Esperando pago')
         WHERE id = v_pay.id;
        IF v_order.status = 'Esperando pago' THEN
            UPDATE public.orders SET status = 'Pendiente', paid_at = now(), updated_at = now() WHERE id = v_order.id;
        END IF;
        RETURN 'APPROVED';
    ELSIF v_st IN ('DECLINED', 'VOIDED', 'ERROR') THEN
        UPDATE public.order_payments
           SET status = v_st, provider_transaction_id = p_transaction_id,
               payment_method_type = p_method, updated_at = now()
         WHERE id = v_pay.id;
        RETURN 'DECLINED';                      -- el pedido sigue «Esperando pago» para reintentar
    END IF;
    RETURN 'PENDING';
END;
$$;
REVOKE ALL ON FUNCTION public.wompi_apply_transaction(text, text, text, bigint, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wompi_apply_transaction(text, text, text, bigint, text, text) TO service_role;

-- Cancela (y repone el stock de) los pedidos que nadie pagó en 30 minutos.
CREATE OR REPLACE FUNCTION public.cancel_stale_unpaid_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_id uuid;
    v_n integer := 0;
BEGIN
    FOR v_id IN
        SELECT o.id FROM public.orders o
         WHERE o.status = 'Esperando pago'
           AND o.created_at < now() - interval '30 minutes'
           AND NOT EXISTS (SELECT 1 FROM public.order_payments p WHERE p.order_id = o.id AND p.status = 'APPROVED')
         FOR UPDATE SKIP LOCKED
    LOOP
        UPDATE public.products p
           SET stock = p.stock + oi.qty
          FROM (SELECT product_id, sum(quantity) AS qty FROM public.order_items WHERE order_id = v_id GROUP BY product_id) oi
         WHERE p.id = oi.product_id;
        UPDATE public.orders
           SET status = 'Cancelado', cancelled_at = now(),
               cancellation_reason = 'Pago en línea no completado', updated_at = now()
         WHERE id = v_id;
        v_n := v_n + 1;
    END LOOP;
    RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_stale_unpaid_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_stale_unpaid_orders() TO service_role;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'cancel-stale-unpaid-orders';
        PERFORM cron.schedule('cancel-stale-unpaid-orders', '*/5 * * * *', 'SELECT public.cancel_stale_unpaid_orders()');
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. cancel_order: el cliente también puede cancelar un pedido «Esperando pago»
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id uuid, p_reason text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_uid         uuid := auth.uid();
    v_order       public.orders%ROWTYPE;
    v_is_staff    boolean;
    v_is_customer boolean;
    v_is_admin    boolean;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión para cancelar un pedido.' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido no existe.' USING ERRCODE = 'P0002';
    END IF;

    v_is_customer := v_order.customer_id = v_uid;
    v_is_staff    := public.can_manage_store(v_order.store_id);
    v_is_admin    := public.is_admin();
    IF NOT (v_is_customer OR v_is_staff OR v_is_admin) THEN
        RAISE EXCEPTION 'No tienes permiso para cancelar este pedido.' USING ERRCODE = '42501';
    END IF;

    IF v_order.status = 'Cancelado' THEN
        RAISE EXCEPTION 'Este pedido ya fue cancelado.' USING ERRCODE = 'P0001';
    END IF;
    IF v_order.status IN ('En curso', 'Entregado') THEN
        RAISE EXCEPTION 'Este pedido ya salió o fue entregado: no se puede cancelar.' USING ERRCODE = 'P0001';
    END IF;
    IF NOT (v_is_staff OR v_is_admin)
       AND v_order.status NOT IN ('Nuevo', 'Pendiente', 'Pendiente de pago en efectivo', 'Esperando pago', 'Confirmado') THEN
        RAISE EXCEPTION 'El negocio ya empezó a preparar tu pedido. Comunícate con el negocio para cancelarlo.' USING ERRCODE = 'P0001';
    END IF;

    -- Devuelve las existencias (una sola vez: el estado ya no puede ser Cancelado).
    UPDATE public.products p
       SET stock = p.stock + oi.qty
      FROM (SELECT product_id, sum(quantity) AS qty FROM public.order_items WHERE order_id = p_order_id GROUP BY product_id) oi
     WHERE p.id = oi.product_id;

    UPDATE public.orders
       SET status = 'Cancelado',
           cancelled_at = now(),
           cancellation_reason = NULLIF(left(btrim(COALESCE(p_reason, '')), 300), ''),
           updated_at = now()
     WHERE id = p_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. create_order con el método «wompi»
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order(
    p_store_id uuid,
    p_items jsonb,                      -- [{"product_id": "...", "quantity": 2}, ...]
    p_delivery_address text,
    p_payment_method text DEFAULT 'efectivo',
    p_notes text DEFAULT NULL,
    p_discount_code text DEFAULT NULL,
    p_shipping_rate_id uuid DEFAULT NULL,
    p_delivery_lat numeric DEFAULT NULL,
    p_delivery_lng numeric DEFAULT NULL,
    p_client_key text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_customer_id uuid := auth.uid();
    v_metodos_permitidos text[] := ARRAY['efectivo', 'wompi'];
    v_store public.stores%ROWTYPE;
    v_line record;
    v_product public.products%ROWTYPE;
    v_subtotal numeric := 0;
    v_service_fee numeric := 2000;   -- debe coincidir con SERVICE_FEE en src/lib/constants.js
    v_shipping_fee numeric;
    v_tax_rate numeric;
    v_tax_amount numeric := 0;
    v_discount record;
    v_discount_amount numeric := 0;
    v_total numeric;
    v_status text;
    v_method text := lower(btrim(COALESCE(p_payment_method, 'efectivo')));
    v_address text := btrim(COALESCE(p_delivery_address, ''));
    v_key text := NULLIF(btrim(COALESCE(p_client_key, '')), '');
    v_order public.orders%ROWTYPE;
    v_items_to_insert jsonb := '[]'::jsonb;
BEGIN
    IF v_customer_id IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión para crear un pedido.' USING ERRCODE = '42501';
    END IF;

    -- Reintento del mismo pedido: se devuelve el que ya existe (no se cobra ni se descuenta dos veces).
    IF v_key IS NOT NULL THEN
        IF char_length(v_key) > 120 THEN
            RAISE EXCEPTION 'La clave del pedido es demasiado larga.';
        END IF;
        PERFORM pg_advisory_xact_lock(hashtextextended(v_customer_id::text || ':' || v_key, 0));
        SELECT * INTO v_order FROM public.orders WHERE customer_id = v_customer_id AND client_key = v_key;
        IF FOUND THEN
            RETURN v_order;
        END IF;
    END IF;

    IF char_length(v_address) < 5 OR char_length(v_address) > 300 THEN
        RAISE EXCEPTION 'Escribe una dirección de entrega completa (entre 5 y 300 caracteres).';
    END IF;
    IF p_notes IS NOT NULL AND char_length(p_notes) > 500 THEN
        RAISE EXCEPTION 'Las instrucciones adicionales no pueden pasar de 500 caracteres.';
    END IF;
    IF NOT (v_method = ANY (v_metodos_permitidos)) THEN
        RAISE EXCEPTION 'Elige un método de pago válido: efectivo o pago en línea.';
    END IF;
    IF (p_delivery_lat IS NULL) <> (p_delivery_lng IS NULL) THEN
        RAISE EXCEPTION 'La ubicación debe incluir latitud y longitud.';
    END IF;
    IF p_delivery_lat IS NOT NULL AND (p_delivery_lat NOT BETWEEN -4.3 AND 13.5 OR p_delivery_lng NOT BETWEEN -79.1 AND -66.8) THEN
        RAISE EXCEPTION 'La ubicación de entrega está fuera de Colombia.';
    END IF;
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El pedido debe tener al menos un producto.';
    END IF;
    IF jsonb_array_length(p_items) > 50 THEN
        RAISE EXCEPTION 'Un pedido puede tener hasta 50 productos distintos.';
    END IF;

    SELECT * INTO v_store FROM public.stores WHERE id = p_store_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El negocio ya no existe.';
    END IF;
    IF v_store.status = 'suspended' THEN
        RAISE EXCEPTION 'Este negocio no está recibiendo pedidos por ahora.';
    END IF;

    -- 1. Recalcular subtotal con precios REALES de la base y validar stock con bloqueo de fila
    --    (evita que dos compras simultáneas sobrevendan). Los productos repetidos se suman y se
    --    bloquean en orden fijo.
    FOR v_line IN
        SELECT (i->>'product_id')::uuid AS product_id,
               sum(CASE WHEN (i->>'quantity') ~ '^[0-9]{1,6}$' THEN (i->>'quantity')::integer END) AS quantity,
               bool_and(COALESCE((i->>'quantity') ~ '^[0-9]{1,6}$', false)) AS ok
          FROM jsonb_array_elements(p_items) i
         GROUP BY 1
         ORDER BY 1
    LOOP
        IF NOT v_line.ok OR v_line.quantity IS NULL OR v_line.quantity < 1 OR v_line.quantity > 999 THEN
            RAISE EXCEPTION 'Cantidad inválida para un producto (de 1 a 999).';
        END IF;

        SELECT * INTO v_product FROM public.products WHERE id = v_line.product_id FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Uno de los productos ya no existe.';
        END IF;
        IF v_product.store_id <> p_store_id THEN
            RAISE EXCEPTION 'Todos los productos de un pedido deben ser de la misma tienda.';
        END IF;
        IF v_product.stock < v_line.quantity THEN
            RAISE EXCEPTION 'No hay stock suficiente de "%".', v_product.name;
        END IF;

        v_subtotal := v_subtotal + (v_product.price * v_line.quantity);
        v_items_to_insert := v_items_to_insert || jsonb_build_object(
            'product_id', v_product.id,
            'quantity', v_line.quantity,
            'price', v_product.price
        );
    END LOOP;

    -- 2. Envío: valida que la tarifa elegida realmente pertenezca a esta tienda.
    IF p_shipping_rate_id IS NOT NULL THEN
        SELECT sr.price INTO v_shipping_fee
        FROM public.shipping_rates sr
        JOIN public.shipping_zones sz ON sz.id = sr.zone_id
        WHERE sr.id = p_shipping_rate_id AND sz.store_id = p_store_id;

        IF v_shipping_fee IS NULL THEN
            RAISE EXCEPTION 'La tarifa de envío seleccionada no es válida para esta tienda.';
        END IF;
    ELSE
        v_shipping_fee := 4000; -- debe coincidir con DELIVERY_BASE_FEE en src/lib/constants.js
    END IF;

    -- 3. Impuestos configurados para la tienda.
    SELECT COALESCE(SUM(rate), 0) INTO v_tax_rate FROM public.taxes WHERE store_id = p_store_id;
    v_tax_amount := v_subtotal * v_tax_rate;

    -- 4. Cupón: redeem_discount() valida vigencia/límite y marca el uso de forma atómica; si el
    --    código no es válido lanza excepción y aborta todo el pedido.
    IF p_discount_code IS NOT NULL AND btrim(p_discount_code) <> '' THEN
        SELECT * INTO v_discount FROM public.redeem_discount(p_discount_code, p_store_id);
        v_discount_amount := CASE
            WHEN v_discount.discount_type = 'percentage' THEN round(v_subtotal * (v_discount.value / 100))
            ELSE LEAST(v_discount.value, v_subtotal)
        END;
    END IF;

    v_total := GREATEST(0, v_subtotal + v_service_fee + v_shipping_fee + v_tax_amount - v_discount_amount);
    v_status := CASE v_method
                    WHEN 'efectivo' THEN 'Pendiente de pago en efectivo'
                    WHEN 'wompi' THEN 'Esperando pago'      -- invisible para el negocio hasta que Wompi apruebe
                    ELSE 'Pendiente' END;

    INSERT INTO public.orders (
        customer_id, store_id, delivery_address, delivery_lat, delivery_lng,
        payment_method, notes, subtotal, service_fee, delivery_fee,
        discount_code, discount_amount, tax_amount, shipping_rate_id, total, status, client_key
    ) VALUES (
        v_customer_id, p_store_id, v_address, p_delivery_lat, p_delivery_lng,
        v_method, NULLIF(btrim(COALESCE(p_notes, '')), ''), v_subtotal, v_service_fee, v_shipping_fee,
        NULLIF(btrim(COALESCE(p_discount_code, '')), ''), v_discount_amount, v_tax_amount, p_shipping_rate_id, v_total, v_status, v_key
    ) RETURNING * INTO v_order;

    -- order_items con el precio REAL leído arriba, no el que mande el cliente. El trigger de stock
    -- resta la cantidad al insertar (no se duplica aquí).
    INSERT INTO public.order_items (order_id, product_id, quantity, price)
    SELECT v_order.id, (i->>'product_id')::uuid, (i->>'quantity')::integer, (i->>'price')::numeric
    FROM jsonb_array_elements(v_items_to_insert) i;

    RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, text, text, text, text, uuid, numeric, numeric, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, text, text, text, text, uuid, numeric, numeric, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, text, text, text, text, uuid, numeric, numeric, text) TO authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- (primero cancelar o resolver los pedidos «Esperando pago»; luego:)
-- DROP POLICY IF EXISTS "Hide unpaid online orders" ON public.orders;
-- DO $$ BEGIN PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'cancel-stale-unpaid-orders'; END $$;
-- DROP FUNCTION IF EXISTS public.cancel_stale_unpaid_orders();
-- DROP FUNCTION IF EXISTS public.wompi_apply_transaction(text, text, text, bigint, text, text);
-- DROP FUNCTION IF EXISTS public.wompi_register_payment(uuid, text, uuid);
-- (restaurar create_order de 20261024_create_order_hardening.sql y cancel_order de 20261014_cancel_order_and_realtime.sql)
-- ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_valid;
-- (los pagos registrados en order_payments se conservan: son evidencia contable)
