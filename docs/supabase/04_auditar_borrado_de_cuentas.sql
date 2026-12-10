-- =============================================================================
-- AmiOriente · Auditoría de lo que cuelga de una cuenta (para «Eliminar cuenta»)
-- Ejecutar en Supabase → SQL Editor. Solo LEE; no cambia nada.
-- =============================================================================
-- «Eliminar cuenta» (migración 20261022) borra auth.users y deja que las llaves foráneas
-- en cascada arrastren el resto. Esta consulta muestra, por cada tabla que apunta a una
-- cuenta (auth.users o profiles), qué pasa al borrarla:
--   CASCADE  → la fila se borra sola (correcto).
--   SET NULL → la fila SOBREVIVE sin dueño (queda rastro; debe borrarlo la función).
--   NO ACTION / RESTRICT → el borrado FALLA mientras existan filas (hay que tratarlas antes).
-- Esperado hoy: SET NULL solo en driver_declarations, client_errors (user_id, resolved_by),
-- chat reports (resolved_by), deliveries (delivery_person_id; se libera, no se borra) y
-- delivery_releases; el resto, CASCADE. Si aparece una tabla nueva con SET NULL/NO ACTION,
-- avísame para añadirla a admin_delete_account.
-- =============================================================================
SELECT c.conrelid::regclass                  AS tabla,
       a.attname                             AS columna,
       c.confrelid::regclass                 AS apunta_a,
       CASE c.confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL'
                          WHEN 'd' THEN 'SET DEFAULT' WHEN 'r' THEN 'RESTRICT' ELSE 'NO ACTION' END AS al_borrar_la_cuenta
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
 WHERE c.contype = 'f'
   AND c.confrelid IN ('auth.users'::regclass, 'public.profiles'::regclass)
   AND c.connamespace = 'public'::regnamespace
 ORDER BY (c.confdeltype = 'c'), c.conrelid::regclass::text, a.attname;
