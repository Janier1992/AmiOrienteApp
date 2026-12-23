# Entorno, despliegue y recuperación

Última revisión: diciembre de 2026. Producción actual: Supabase (nube) + Vercel (`https://ami-oriente-app.vercel.app`).
La migración a un servidor propio (VPS) queda para después del piloto.

## Instalación local
```bash
npm ci
cp .env.example .env     # completar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (nunca subir .env)
npm run dev              # http://localhost:3000
```
Comandos de calidad: `npm run lint` · `npm test` · `npm run build` · `npm audit --omit=dev` ·
`bash tools/db-test/run.sh` (PostgreSQL local; ver `CONTRIBUTING.md`) · `npm run test:e2e` (requiere Playwright y `npx vite build --outDir dist-e2e`).
No hay TypeScript: no existe revisión de tipos.

## Variables de entorno (solo nombres; los valores van en Vercel, nunca en el repositorio)
| Variable | Para qué | Obligatoria |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Proyecto de Supabase (la llave `anon` es pública por diseño; la de servicio **nunca** va en la app) | Sí |
| `VITE_MAPTILER_KEY` | Mapas y búsqueda de direcciones (restringida al dominio en el panel de MapTiler). Sin ella usa OpenStreetMap (solo pruebas) | Recomendada |
| `VITE_MAPTILER_STYLE`, `VITE_MAP_PROVIDER`, `VITE_MAP_TILES_URL` | Estilo del mapa, proveedor forzado (`maptiler`, `osm` o `google`), servidor de mapas propio | No |
| `VITE_GOOGLE_MAPS_KEY`, `VITE_GOOGLE_MAP_ID` | Google Maps para el seguimiento del pedido (de pago por uso; ver `docs/MAPAS_GOOGLE.md`). Solo se usa con `VITE_MAP_PROVIDER=google` | No |
| `VITE_LEGAL_NAME`, `VITE_LEGAL_NIT`, `VITE_LEGAL_ADDRESS`, `VITE_LEGAL_PHONE`, `VITE_LEGAL_EMAIL` | Datos de quien opera la plataforma (Términos, Privacidad, Contacto) | Sí, antes de comercializar |
| `VITE_DEMO_MODE` | Datos de ejemplo para presentaciones. **Nunca en producción** | No |
| `VITE_APP_VERSION` | La pone el compilador con el commit; la usa el registro de errores | Automática |
Las variables `VITE_*` se leen al compilar: tras cambiarlas hay que volver a desplegar.

## Supabase
- Autenticación: URL del sitio `https://ami-oriente-app.vercel.app/` y URL de redirección `https://ami-oriente-app.vercel.app/**`; plantillas de «Reset Password» y «Confirm signup» con enlace por `token_hash` (ver `docs/PILOTO.md`).
- Migraciones: carpeta `database_updates/`, en orden de fecha. `docs/supabase/03_verificar_migraciones.sql` indica cuáles están aplicadas (hoy: 25 filas, todas `true`).
- Políticas y funciones reales: `docs/supabase/05b_auditoria_en_una_consulta.sql` (solo lectura).
- Automatizaciones: `pg_cron` (borrado de chats y errores a los 30 días, limpieza de ubicaciones).

## Cómo se despliega un cambio
1. Rama → pull request → CI en verde (`verificar`, `base-de-datos`, `secretos`) → fusión autorizada por el responsable.
2. Vercel despliega solo al fusionar en `main`.
3. **Si el cambio trae una migración, el orden importa** (cada archivo lo dice en su cabecera). Regla práctica:
   - Cambios que la app nueva **necesita** (funciones nuevas): migración primero, fusión enseguida (Lotes 3 y 4).
   - Cambios que la app vieja **no tolera** (se cierran escrituras directas que la app vieja usaba): fusionar y desplegar primero, migración después (Lote 1).
   - Siempre copia de seguridad en Supabase (Database → Backups) antes de ejecutar una migración.

## Recuperación (rollback)
- **App:** Vercel → Deployments → la publicación anterior → *Instant Rollback* (segundos). Si el problema vino con una migración, revierte también la migración.
- **Base de datos:** cada migración de `20261022` en adelante termina con un bloque `ROLLBACK` comentado. Se ejecuta a mano, en orden inverso (la última aplicada primero), y se vuelve a correr el verificador.
- **Datos:** las copias automáticas diarias existen solo en los planes de pago de Supabase; en el plan gratuito no hay (Database → Backups aparece vacío). Confirma en qué plan está el proyecto y, si es gratuito, descarga una copia manual antes de cada migración y pasa a un plan de pago antes de operar con negocios reales. Una restauración completa **no** se ha probado todavía: ver `docs/BACKLOG.md`.
- **Cuentas:** el administrador puede eliminar una cuenta por completo (no se puede deshacer).

## Lista de comprobación antes de abrir el piloto
- [ ] Verificador `03`: todas las filas en `true`.
- [ ] Variables de Vercel completas (tabla de arriba) y último despliegue en estado «Ready».
- [ ] Cuenta de administrador con `role = admin`.
- [ ] Ensayo completo con las tres cuentas sobre la versión desplegada (`docs/PILOTO.md`, sección 3).
- [ ] Copia de seguridad reciente en Supabase (y plan de pago activo; el gratuito no hace copias ni evita la pausa por inactividad).
- [ ] Una persona responsable de revisar «Errores de la app» y «Soporte» cada día.
- [ ] Teléfonos de prueba: un Android y un iPhone, con datos móviles.
