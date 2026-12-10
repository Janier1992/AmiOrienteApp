-- =============================================================================
-- AmiOriente · Privacidad del domiciliario y cupones (2026-10-25)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261024_create_order_hardening.sql.
-- Haz una copia de seguridad antes (Database → Backups). Idempotente.
-- Sin BEGIN/COMMIT: el editor de Supabase no los admite en bloque.
-- =============================================================================
-- Qué corrige (auditoría de la base real, 2026-12):
--  1. Un domiciliario leía la fila completa (cliente, dirección exacta, coordenadas, total)
--     de TODO pedido «Listo para recogida» de cualquier tienda, antes de aceptarlo.
--     Ahora ve solo: tienda y su dirección, zona de entrega (si la tienda la configuró),
--     valor del domicilio, lo que ganaría y si hay que cobrar en efectivo.
--     Los datos del cliente (dirección, ubicación, teléfono) llegan al aceptar.
--  2. Un domiciliario que ya aceptó NO podía leer su propio pedido «En curso» (no había
--     política para eso): sus pantallas de «En curso» e «Historial» dependían de una lectura
--     que la base bloqueaba. Ahora las sirven funciones propias, solo con lo necesario.
--  3. Cupones: dejan de ser legibles por visitantes sin sesión y los vencidos dejan de verse;
--     nadie puede «gastar» cupos de cupones ajenos llamando a redeem_discount directo
--     (solo create_order, que corre con permisos del servidor, lo usa).
--
-- Reversión: ver el bloque «ROLLBACK» al final del archivo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Pedidos disponibles (lo que ve el domiciliario ANTES de aceptar)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_available_orders()
RETURNS TABLE (
    order_id       uuid,
    ordered_at     timestamptz,
    store_id       uuid,
    store_name     text,
    store_address  text,
    zone_name      text,
    delivery_fee   numeric,
    driver_earning numeric,
    pay_cash       boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF auth.uid() IS NULL
       OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'domiciliario') THEN
        RAISE EXCEPTION 'Solo los domiciliarios pueden ver los pedidos disponibles.' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT o.id,
           o.created_at,
           s.id,
           s.name,
           s.address,
           sz.name,
           COALESCE(o.delivery_fee, 0),
           ROUND(COALESCE(o.delivery_fee, 0) * 0.70),   -- debe coincidir con handle_delivery_completed (70 %)
           (o.payment_method = 'efectivo')
      FROM public.orders o
      JOIN public.stores s ON s.id = o.store_id
      LEFT JOIN public.shipping_rates sr ON sr.id = o.shipping_rate_id
      LEFT JOIN public.shipping_zones sz ON sz.id = sr.zone_id
     WHERE o.status = 'Listo para recogida'
       AND NOT EXISTS (SELECT 1 FROM public.deliveries d
                        WHERE d.order_id = o.id
                          AND d.delivery_person_id IS NOT NULL
                          AND d.status IN ('Asignado', 'Recogido', 'En camino'))
     ORDER BY o.created_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.get_available_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_available_orders() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Mi entrega en curso (con los datos del pedido que el domiciliario necesita)
--    Devuelve el mismo formato que antes daba la consulta anidada (entrega + orders).
-- -----------------------------------------------------------------------------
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
               'stores', jsonb_build_object('name', s.name, 'address', s.address, 'contact_phone', s.contact_phone),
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

-- -----------------------------------------------------------------------------
-- 3. Mi historial de entregas (con su liquidación)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_delivery_history(p_limit integer DEFAULT 20)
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

    SELECT COALESCE(jsonb_agg(h.fila ORDER BY h.entregada DESC), '[]'::jsonb)
      INTO v_result
      FROM (
        SELECT d.delivered_at AS entregada,
               to_jsonb(d) || jsonb_build_object(
                   'orders', jsonb_build_object(
                       'total', o.total,
                       'delivery_fee', o.delivery_fee,
                       'delivery_address', o.delivery_address,
                       'stores', jsonb_build_object('name', s.name)),
                   'delivery_payouts', (SELECT jsonb_build_object('amount', dp.amount, 'status', dp.status, 'paid_at', dp.paid_at)
                                          FROM public.delivery_payouts dp WHERE dp.delivery_id = d.id)
               ) AS fila
          FROM public.deliveries d
          JOIN public.orders o ON o.id = d.order_id
          JOIN public.stores s ON s.id = o.store_id
         WHERE d.delivery_person_id = auth.uid()
           AND d.status = 'Entregado'
         ORDER BY d.delivered_at DESC NULLS LAST
         LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 20), 100))
      ) h;

    RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION public.get_my_delivery_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_delivery_history(integer) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. El domiciliario deja de leer pedidos y entregas ajenas por la API
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow delivery personnel to see available orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery personnel can see available deliveries" ON public.deliveries;

-- -----------------------------------------------------------------------------
-- 5. Cupones
-- -----------------------------------------------------------------------------
-- Las promociones vigentes se muestran a quien tiene sesión (pestaña «Cupones» del cliente).
-- Visitantes sin sesión y cupones vencidos ya no se ven. El equipo del negocio conserva su
-- política «Store members can manage their own discounts» (ver y editar todos los suyos).
DROP POLICY IF EXISTS "Allow public read for discounts" ON public.discounts;
DROP POLICY IF EXISTS "Anyone can view active discounts" ON public.discounts;
DROP POLICY IF EXISTS "Signed-in users can view active discounts" ON public.discounts;
CREATE POLICY "Signed-in users can view active discounts" ON public.discounts
    FOR SELECT TO authenticated USING (expires_at > now());

-- Gastar un cupo solo lo hace create_order (corre como dueño de la función, no necesita este permiso).
REVOKE ALL ON FUNCTION public.redeem_discount(text, uuid) FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- DROP FUNCTION IF EXISTS public.get_available_orders();
-- DROP FUNCTION IF EXISTS public.get_my_active_delivery();
-- DROP FUNCTION IF EXISTS public.get_my_delivery_history(integer);
-- CREATE POLICY "Allow delivery personnel to see available orders" ON public.orders FOR SELECT
--   USING (status = 'Listo para recogida' AND (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'domiciliario');
-- CREATE POLICY "Delivery personnel can see available deliveries" ON public.deliveries FOR SELECT
--   USING (status = 'Buscando' AND (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'domiciliario');
-- DROP POLICY IF EXISTS "Signed-in users can view active discounts" ON public.discounts;
-- CREATE POLICY "Anyone can view active discounts" ON public.discounts FOR SELECT USING (true);
-- GRANT EXECUTE ON FUNCTION public.redeem_discount(text, uuid) TO authenticated;
