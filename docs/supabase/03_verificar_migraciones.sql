-- =============================================================================
-- AmiOriente · ¿Qué migraciones ya están aplicadas? (solo lectura)
-- Pegar COMPLETO en Supabase → SQL Editor y ejecutar. No modifica nada.
-- Cada fila dice si lo que crea esa migración ya existe: true = aplicada.
-- =============================================================================
SELECT migracion, aplicada
FROM (
  VALUES
    (1, '20261008_security_critical_fixes (protecciones de pedidos y perfiles)',
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_orders_write')
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_profile_columns')),
    (2, '20261008_delivery_status_rpc (update_delivery_status)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'update_delivery_status')),
    (3, '20261009_teams_plans_commissions (equipos, planes, comisiones)',
        to_regclass('public.plans') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'add_store_member')),
    (4, '20261010_legal_consents (autorizaciones)',
        to_regclass('public.legal_consents') IS NOT NULL),
    (5, '20261011_driver_declarations (declaración firmada)',
        to_regclass('public.driver_declarations') IS NOT NULL),
    (6, '20261012_accept_order_requires_declaration',
        COALESCE((SELECT pg_get_functiondef(p.oid) LIKE '%driver_declarations%'
                    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                   WHERE n.nspname = 'public' AND p.proname = 'accept_order' LIMIT 1), false)),
    (7, '20261013_driver_photo (foto del domiciliario)',
        to_regclass('public.driver_photos') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'get_order_driver')),
    (8, '20261014_cancel_order_and_realtime (cancelar y avisos en vivo)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'cancel_order')
        AND EXISTS (SELECT 1 FROM pg_publication_tables
                     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders')),
    (9, '20261015_order_chat (mensajes cliente-domiciliario)',
        to_regclass('public.order_messages') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'send_order_message')
        AND EXISTS (SELECT 1 FROM pg_publication_tables
                     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_messages')),
    (10, '20261016_chat_reports_admin (reportes del chat para el administrador)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'admin_list_order_chat_reports')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'resolve_order_chat_report')),
    (11, '20261017_driver_contact_and_location (Llamar y privacidad de la ubicación)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'get_order_customer_contact')
        AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_clear_driver_location')),
    (12, '20261018_client_error_log (registro de errores de la app)',
        to_regclass('public.client_errors') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'log_client_error')),
    (13, '20261019_client_error_log_hardening (cupo propio para visitantes y ruta sin fragmento)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'log_client_error'
                   AND pg_get_functiondef(p.oid) LIKE '%>= 60%')),
    (14, '20261020_drivers_only_see_ready_orders (los domiciliarios solo ven pedidos «Listo para recogida»)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'accept_order'
                   AND pg_get_functiondef(p.oid) LIKE '%<> ''Listo para recogida''%')),
    (15, '20261021_release_order (el domiciliario puede devolver un pedido «En curso»)',
        to_regclass('public.delivery_releases') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'release_order')),
    (16, 'pg_cron activa (borrado automático de chats y errores a los 30 días)',
        EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')),
    (17, '20261022_admin_delete_account (eliminar cuentas por completo desde el portal admin)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'admin_delete_account')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'admin_list_accounts')),
    (18, '20261023_orders_state_machine (estados de pedido validados en el servidor; entregas solo por función)',
        EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'channel')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'set_order_status')
        AND NOT EXISTS (SELECT 1 FROM pg_policies
                         WHERE schemaname = 'public' AND tablename = 'deliveries' AND cmd <> 'SELECT')),
    (19, '20261024_create_order_hardening (pedidos validados y a prueba de reintentos)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'create_order'
                   AND pg_get_function_identity_arguments(p.oid) LIKE '%p_client_key%')
        AND EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'client_key')),
    (20, '20261025_driver_privacy_and_coupons (el domiciliario solo ve lo necesario; cupones protegidos)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'get_available_orders')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'get_my_active_delivery')
        AND NOT EXISTS (SELECT 1 FROM pg_policies
                         WHERE schemaname = 'public' AND tablename = 'orders'
                           AND policyname = 'Allow delivery personnel to see available orders')),
    (21, '20261026_storage_realtime_indexes (subir imágenes y logo, límites, avisos en vivo, índices)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'can_manage_store_folder')
        AND EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'product-images' AND file_size_limit = 5242880)
        AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_orders_status')),
    (22, '20261027_delivery_proof_and_push (foto de entrega privada y avisos push)',
        EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'delivery-proofs' AND NOT public)
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'save_delivery_proof')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'save_push_subscription')
        AND to_regclass('public.push_subscriptions') IS NOT NULL),
    (23, '20261028_admin_set_store_modules (el administrador oculta módulos de un negocio)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'admin_set_store_modules')
        AND EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'stores' AND column_name = 'disabled_modules')),
    (24, '20261029_store_enabled_modules (módulos habilitados por negocio: solo se ve lo marcado)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'admin_set_store_enabled_modules')
        AND EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'stores' AND column_name = 'enabled_modules')),
    (25, '20261030_wompi_payments (pago en línea con Wompi: pedidos «Esperando pago», pagos y limpieza automática)',
        to_regclass('public.order_payments') IS NOT NULL
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'wompi_apply_transaction')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'cancel_stale_unpaid_orders')
        AND EXISTS (SELECT 1 FROM pg_policies
                     WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'Hide unpaid online orders')),
    (26, '20261031_delivery_photo_in_chat (foto de entrega en el chat y detalle del historial del domiciliario)',
        EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'post_delivery_photo_message')
        AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'public' AND p.proname = 'get_my_delivery_detail')
        AND EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'order_messages' AND column_name = 'image_path')),
    (27, '20261032_address_coordinates (direcciones con ubicación real: punto exacto del cliente y del negocio)',
        EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'user_addresses' AND column_name = 'lat')
        AND EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'stores' AND column_name = 'latitude')
        AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_addresses_coords_check')),
    (28, '20261033_single_commission_model (todo por comisión: un solo plan al 12 %, equipo de 10)',
        (SELECT count(*) FROM public.plans) = 1
        AND EXISTS (SELECT 1 FROM public.plans WHERE id = 'basic' AND commission_percent = 12 AND max_team_members = 10)),
    (29, '20261034_legacy_functions_cleanup (funciones antiguas: sin acceso a complete_delivery, search_path fijo)',
        (to_regprocedure('public.complete_delivery(uuid)') IS NULL
         OR NOT has_function_privilege('authenticated', to_regprocedure('public.complete_delivery(uuid)'), 'EXECUTE'))
        AND (to_regprocedure('public.get_store_stats(uuid)') IS NULL
             OR (SELECT proconfig IS NOT NULL FROM pg_proc WHERE oid = to_regprocedure('public.get_store_stats(uuid)')))),
    (30, '20261035_tourism_refresh (Turismo: lugares reales de Marinilla y el Oriente, sin duplicados ni datos de ejemplo)',
        (SELECT count(*) FROM public.tourism_spots) >= 16
        AND NOT EXISTS (SELECT 1 FROM public.tourism_spots GROUP BY lower(name) HAVING count(*) > 1)
        AND EXISTS (SELECT 1 FROM public.tourism_spots WHERE name = 'Capilla de Jesús Nazareno')
        AND NOT EXISTS (SELECT 1 FROM public.tourism_spots WHERE image_urls[1] LIKE '%unsplash.com%'))
) AS t(orden, migracion, aplicada)
ORDER BY orden;
