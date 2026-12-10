-- =============================================================================
-- AmiOriente · Eliminar cuentas por completo desde el portal de administración (2026-10-22)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261021_release_order.sql.
-- Idempotente. Sin BEGIN/COMMIT: el editor de Supabase no los admite en bloque.
-- =============================================================================
-- Para qué: durante el piloto se crean y se borran cuentas de prueba. Borrar solo el
-- negocio deja viva la cuenta de acceso (auth.users) y el correo queda «ya registrado».
--
--  · admin_list_accounts(p_search): lista TODAS las cuentas de acceso, también las que
--    quedaron sin perfil. Solo administrador.
--  · admin_delete_account(p_user_id, p_force): elimina la cuenta y todo lo que cuelga de
--    ella, sin dejar rastro en la base de datos:
--      - cuenta de acceso (auth.users, con sus sesiones) y perfil;
--      - negocios que posee, con productos, pedidos, entregas y movimientos;
--      - pedidos que hizo como cliente (con su chat y entregas);
--      - consentimientos, foto y declaración firmada del domiciliario (también la que
--        quedó sin vincular con ese correo), reportes, tiques de soporte, ubicación;
--      - errores de la app y devoluciones de pedidos ligados a la cuenta.
--    Si era domiciliario con un pedido «En curso», el pedido no se pierde: queda libre
--    para otro domiciliario («Listo para recogida» o «En preparación» si ya lo recogió).
--    No se puede borrar la propia cuenta ni la de otro administrador. Si la cuenta
--    tiene pedidos sin terminar se rechaza, salvo que se confirme con p_force = true.
--
-- Limitaciones: las imágenes subidas a Storage (fotos de productos) no se borran con SQL;
-- se limpian desde Storage si hace falta. No se guarda bitácora del borrado (a propósito).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_list_accounts(p_search text DEFAULT NULL)
RETURNS TABLE (
    id uuid,
    email text,
    full_name text,
    phone text,
    role text,
    has_profile boolean,
    created_at timestamptz,
    last_sign_in_at timestamptz,
    stores text,
    open_orders bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_term text := lower(btrim(coalesce(p_search, '')));
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Solo el administrador de la plataforma puede ver las cuentas.';
    END IF;

    RETURN QUERY
    SELECT u.id,
           coalesce(u.email, p.email)::text,
           p.full_name,
           p.phone,
           p.role,
           (p.id IS NOT NULL),
           u.created_at,
           u.last_sign_in_at,
           (SELECT string_agg(s.name, ', ' ORDER BY s.name) FROM public.stores s WHERE s.owner_id = u.id),
           (SELECT count(*) FROM public.orders o
             WHERE o.status NOT IN ('Entregado', 'Cancelado')
               AND (o.customer_id = u.id
                    OR o.store_id IN (SELECT s2.id FROM public.stores s2 WHERE s2.owner_id = u.id)))
      FROM auth.users u
      LEFT JOIN public.profiles p ON p.id = u.id
     WHERE v_term = ''
        OR lower(coalesce(u.email, '')) LIKE '%' || v_term || '%'
        OR lower(coalesce(p.full_name, '')) LIKE '%' || v_term || '%'
        OR lower(coalesce(p.role, '')) LIKE '%' || v_term || '%'
        OR EXISTS (SELECT 1 FROM public.stores s3
                    WHERE s3.owner_id = u.id AND lower(s3.name) LIKE '%' || v_term || '%')
     ORDER BY u.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_account(p_user_id uuid, p_force boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_email        text;
    v_role         text;
    v_open_orders  integer;
    v_stores       integer;
    v_orders       integer;
    v_reassigned   integer := 0;
    v_ord          record;
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Solo el administrador de la plataforma puede eliminar cuentas.';
    END IF;
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'Falta indicar la cuenta.';
    END IF;
    IF p_user_id = auth.uid() THEN
        RAISE EXCEPTION 'No puedes eliminar tu propia cuenta de administrador.';
    END IF;

    SELECT u.email INTO v_email FROM auth.users u WHERE u.id = p_user_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La cuenta no existe (puede que ya se haya eliminado).';
    END IF;
    SELECT p.role INTO v_role FROM public.profiles p WHERE p.id = p_user_id;
    IF v_role = 'admin' THEN
        RAISE EXCEPTION 'No se puede eliminar a otro administrador. Cámbiale primero el rol.';
    END IF;

    -- Pedidos sin terminar de la cuenta (como cliente o como dueño de negocio).
    SELECT count(*) INTO v_open_orders FROM public.orders o
     WHERE o.status NOT IN ('Entregado', 'Cancelado')
       AND (o.customer_id = p_user_id
            OR o.store_id IN (SELECT s.id FROM public.stores s WHERE s.owner_id = p_user_id));
    IF v_open_orders > 0 AND NOT coalesce(p_force, false) THEN
        RAISE EXCEPTION 'PEDIDOS_ACTIVOS: la cuenta tiene % pedido(s) sin terminar. Confirma para eliminarla de todos modos.', v_open_orders;
    END IF;

    SELECT count(*) INTO v_stores FROM public.stores WHERE owner_id = p_user_id;
    SELECT count(*) INTO v_orders FROM public.orders o
     WHERE o.customer_id = p_user_id
        OR o.store_id IN (SELECT s.id FROM public.stores s WHERE s.owner_id = p_user_id);

    -- Domiciliario con pedidos «En curso»: se liberan para que otro los tome (el pedido es de otras personas).
    FOR v_ord IN
        SELECT o.id AS order_id, d.status AS delivery_status
          FROM public.deliveries d
          JOIN public.orders o ON o.id = d.order_id
         WHERE d.delivery_person_id = p_user_id
           AND o.status = 'En curso'
           AND o.customer_id IS DISTINCT FROM p_user_id
           AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = o.store_id AND s.owner_id = p_user_id)
    LOOP
        UPDATE public.orders
           SET status = CASE WHEN v_ord.delivery_status IN ('Recogido', 'En camino')
                             THEN 'En preparación' ELSE 'Listo para recogida' END
         WHERE id = v_ord.order_id;
        UPDATE public.deliveries SET delivery_person_id = NULL, status = 'Buscando'
         WHERE order_id = v_ord.order_id;
        IF to_regclass('public.order_messages') IS NOT NULL THEN
            EXECUTE 'DELETE FROM public.order_messages WHERE order_id = $1' USING v_ord.order_id;
        END IF;
        v_reassigned := v_reassigned + 1;
    END LOOP;

    -- Movimientos contables de lo que se va a borrar (esta tabla no tiene llave foránea).
    IF to_regclass('public.transactions') IS NOT NULL THEN
        EXECUTE 'DELETE FROM public.transactions
                  WHERE store_id IN (SELECT id FROM public.stores WHERE owner_id = $1)
                     OR order_id IN (SELECT id FROM public.orders WHERE customer_id = $1)'
          USING p_user_id;
    END IF;

    -- Registros que, por diseño, sobreviven a la cuenta (SET NULL): aquí se borran.
    IF to_regclass('public.driver_declarations') IS NOT NULL THEN
        EXECUTE 'DELETE FROM public.driver_declarations
                  WHERE user_id = $1 OR ($2 IS NOT NULL AND lower(email) = lower($2))'
          USING p_user_id, v_email;
    END IF;
    IF to_regclass('public.client_errors') IS NOT NULL THEN
        EXECUTE 'DELETE FROM public.client_errors WHERE user_id = $1' USING p_user_id;
    END IF;
    IF to_regclass('public.delivery_releases') IS NOT NULL THEN
        EXECUTE 'DELETE FROM public.delivery_releases WHERE delivery_person_id = $1' USING p_user_id;
    END IF;

    -- Pedidos de sus negocios: primero ellos (con sus líneas y entregas); si se dejan al
    -- cascada del negocio, order_items bloquea el borrado de los productos ya vendidos.
    DELETE FROM public.orders
     WHERE store_id IN (SELECT id FROM public.stores WHERE owner_id = p_user_id);

    -- La cuenta de acceso: arrastra perfil, negocios, pedidos, chat, foto, consentimientos,
    -- tiques, ubicación y sesiones por las llaves foráneas en cascada.
    DELETE FROM auth.users WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'email', v_email,
        'role', v_role,
        'stores_deleted', v_stores,
        'orders_deleted', v_orders,
        'deliveries_released', v_reassigned
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_accounts(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_account(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_accounts(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_account(uuid, boolean) TO authenticated;
