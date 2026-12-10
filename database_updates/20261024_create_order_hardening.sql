-- =============================================================================
-- AmiOriente · create_order más estricto y a prueba de reintentos (2026-10-24)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261023_orders_state_machine.sql.
-- Haz una copia de seguridad antes (Database → Backups). Idempotente.
-- Sin BEGIN/COMMIT: el editor de Supabase no los admite en bloque.
-- =============================================================================
-- Qué cambia en create_order (el único camino por el que un cliente crea un pedido):
--  1. Tienda suspendida: no recibe pedidos.
--  2. Método de pago: por ahora solo «efectivo» (lo que el producto soporta hoy). Al
--     habilitar la pasarela se amplía la lista en una sola línea (v_metodos_permitidos).
--  3. Dirección de entrega: entre 5 y 300 caracteres. Notas: hasta 500.
--  4. Ubicación: latitud y longitud van juntas y deben estar dentro de Colombia.
--  5. Cantidades: enteros de 1 a 999 por producto y hasta 50 productos distintos por
--     pedido (límites técnicos anti-abuso, no una política comercial).
--  6. Productos repetidos en el mismo pedido se suman antes de validar el stock; se
--     bloquean en orden fijo (evita bloqueos cruzados entre pedidos simultáneos).
--  7. Clave anti-duplicado (p_client_key): si la app reintenta el mismo pedido (corte de
--     red, doble clic), se devuelve el pedido ya creado en vez de crear otro.
--
-- La firma de la función cambia (se añade p_client_key): se elimina la anterior para que
-- PostgREST no encuentre dos versiones. Reversión: ver el final del archivo.
-- =============================================================================

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS client_key text;
CREATE UNIQUE INDEX IF NOT EXISTS orders_customer_client_key_uidx
    ON public.orders (customer_id, client_key) WHERE client_key IS NOT NULL;

DROP FUNCTION IF EXISTS public.create_order(uuid, jsonb, text, text, text, text, uuid, numeric, numeric);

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
    v_metodos_permitidos text[] := ARRAY['efectivo'];   -- ampliar al habilitar la pasarela de pagos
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
        RAISE EXCEPTION 'Por ahora solo se acepta pago en efectivo contra entrega.';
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
    v_status := CASE WHEN v_method = 'efectivo' THEN 'Pendiente de pago en efectivo' ELSE 'Pendiente' END;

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
-- DROP FUNCTION IF EXISTS public.create_order(uuid, jsonb, text, text, text, text, uuid, numeric, numeric, text);
-- Luego volver a ejecutar 20261007_server_side_order_totals.sql (recrea la función anterior).
-- DROP INDEX IF EXISTS public.orders_customer_client_key_uidx;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS client_key;
