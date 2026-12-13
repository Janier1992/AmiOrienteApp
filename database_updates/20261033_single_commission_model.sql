-- =============================================================================
-- AmiOriente · Modelo único «todo por comisión»: 12 % por venta, sin planes (2026-12-13)
-- Ejecutar en Supabase → SQL Editor DESPUÉS de 20261032_address_coordinates.sql.
-- Haz una copia de seguridad antes. Idempotente. Sin BEGIN/COMMIT.
-- =============================================================================
-- Qué cambia:
--  · Queda UN solo plan (id interno «basic», para no romper las suscripciones existentes):
--    «Comisión por venta», sin mensualidad, comisión del 12 % sobre el subtotal de productos
--    de cada venta y equipo de hasta 10 personas por negocio.
--  · Se eliminan los planes «Profesional» y «Empresarial» (0 negocios los usaban).
--  · Aplica a los pedidos NUEVOS: cada transacción guarda la tasa vigente al crearse
--    (transactions.commission_rate), así que el historial no cambia.
-- Nada más se toca: store_plan() sigue devolviendo «basic» y admin_set_store_plan queda en la
-- base sin uso en la interfaz (reversibilidad).
-- Reversión: ver el bloque «ROLLBACK» al final.
-- =============================================================================

-- Seguridad: si algún negocio usara los planes que se eliminan, se aborta sin tocar nada.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.subscriptions WHERE plan_id IN ('pro', 'enterprise')) THEN
        RAISE EXCEPTION 'Hay negocios con plan Profesional o Empresarial. Cámbialos a «basic» antes de ejecutar esta migración.';
    END IF;
END $$;

INSERT INTO public.plans (id, name, description, price_cop, commission_percent, max_team_members, features, sort_order)
VALUES ('basic', 'Comisión por venta',
        'Sin mensualidad ni costos fijos: pagas solo cuando vendes.',
        0, 12, 10,
        '["Productos y pedidos ilimitados","Panel de control del negocio, con las herramientas de tu tipo de negocio","Equipo de hasta 10 personas (tú y 9 colaboradores)","Domiciliarios, mapa y seguimiento del pedido incluidos","Pagos en efectivo y, cuando el administrador lo active, pagos en línea"]'::jsonb,
        1)
ON CONFLICT (id) DO UPDATE
   SET name = EXCLUDED.name,
       description = EXCLUDED.description,
       price_cop = EXCLUDED.price_cop,
       commission_percent = EXCLUDED.commission_percent,
       max_team_members = EXCLUDED.max_team_members,
       features = EXCLUDED.features,
       sort_order = EXCLUDED.sort_order;

DELETE FROM public.plans WHERE id IN ('pro', 'enterprise');

-- =============================================================================
-- ROLLBACK (solo si hace falta volver atrás; ejecutar manualmente)
-- =============================================================================
-- UPDATE public.plans SET name = 'Básico', description = 'Para empezar a vender sin costo fijo: pagas solo cuando vendes.',
--        commission_percent = 10, max_team_members = 2,
--        features = '["Productos y pedidos ilimitados","Panel de control del negocio","Equipo de hasta 2 personas (tú y 1 colaborador)","Pagos en efectivo y transferencia"]'::jsonb
--  WHERE id = 'basic';
-- INSERT INTO public.plans (id, name, description, price_cop, commission_percent, max_team_members, features, sort_order) VALUES
--  ('pro', 'Profesional', 'Para negocios con ventas constantes: sin comisión por venta.', 59900, 0, 10,
--   '["Todo lo del plan Básico","0 % de comisión por venta","Equipo de hasta 10 personas","Posicionamiento destacado en la app","Soporte prioritario"]'::jsonb, 2),
--  ('enterprise', 'Empresarial', 'Para operaciones grandes o con necesidades a medida. Se acuerda con ventas.', 0, 0, NULL,
--   '["Todo lo del plan Profesional","Equipo ilimitado","Condiciones y comisiones a convenir","Gerente de cuenta dedicado"]'::jsonb, 3)
-- ON CONFLICT (id) DO NOTHING;
