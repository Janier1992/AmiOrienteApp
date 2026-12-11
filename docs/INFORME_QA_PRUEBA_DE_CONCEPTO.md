# Informe QA · preparación para las pruebas de concepto reales

**Proyecto:** AmiOriente · **Versión:** `main` en `c4ecce5` (incluye PR #58) · **Fecha:** 2026-12-11
**Alcance:** validación técnica automatizada + revisión estática dirigida por riesgo, ejecutada en un entorno local aislado (sin acceso a la base ni a Vercel de producción).
**Modo:** `release-check` · **Responsable técnico:** agente QA (recomendación técnica; la decisión de liberar es del responsable del producto).

## Veredicto: GO WITH RISKS (para una prueba de concepto controlada)

La aplicación está técnicamente lista para una **prueba de concepto real con pocos negocios, monitoreada y con soporte presente**. No se encontraron defectos críticos ni altos en lo que se pudo ejecutar. Hay **riesgos residuales** (abajo) que el responsable debe aceptar de forma explícita y varias verificaciones que **solo se pueden hacer en producción y con celulares reales** (marcadas `BLOCKED`). Este veredicto **no** equivale a «libre de errores».

## 1. Evidencia de ejecución

| # | Comprobación | Comando | Resultado | Evidencia |
|---|---|---|---|---|
| E1 | Análisis estático | `npm run lint` | **PASS** (0 errores) | sin salida de error |
| E2 | Pruebas unitarias/componentes | `npx vitest run` | **PASS** · 74 archivos · 565 pruebas | salida guardada localmente |
| E3 | Compilación de producción | `npm run build` | **PASS** · `push-sw.js` presente en `dist/` y cargado desde `dist/sw.js` | |
| E4 | Vulnerabilidades en dependencias de producción | `npm audit --omit=dev --audit-level=high` | **PASS** · 0 vulnerabilidades | |
| E5 | Seguridad de la base de datos (réplica local) | `bash tools/db-test/run.sh` | **PASS** · antes de las migraciones los ataques funcionan (33 pruebas, prueba que son reales); después de las 29 migraciones, **487 pruebas, 0 fallos** | `TODO OK` |
| E6 | Humo de interfaz (navegador real, red simulada) | `npm run test:e2e` | **PASS** · 29/29 (incl. móvil 390 px sin scroll horizontal, página 404, textos legales, sin dominios externos inesperados) | |
| E7 | Secretos en el repositorio | búsqueda de patrones (JWT, `service_role`, claves privadas, VAPID privada, AWS) en el árbol versionado | **PASS** · sin hallazgos; solo `.env.example` está versionado | |
| E8 | CI de GitHub sobre `main` | `verificar`, `base-de-datos`, `secretos` | **PASS** en el último PR fusionado | |

## 2. Cobertura por flujo del piloto

| Flujo | Cobertura automatizada | Estado |
|---|---|---|
| Cliente: registro → carrito → pago (solo con cuenta, regreso al pago) | `CartSidebarSinCuenta`, `CheckoutSinCuenta`, `postAuthRedirect`, `authRoutes`, `Checkout` | PASS (lógica) · correo real: **BLOCKED** |
| Cliente: crear pedido (total en servidor, idempotencia, ubicación) | db-test `test_create_order`, vitest checkout | PASS |
| Cliente: cancelar, chat | db-test `test_cancel_order`, `test_order_chat`, vitest chat (5 archivos) | PASS |
| Negocio: confirmar → preparar → listo; estados válidos | db-test `test_state_machine`, vitest `orderRules` | PASS |
| Negocio: módulos por tipo de negocio y portal admin | vitest `dashboardModules` (todos los tipos), `adminService`; db-test `test_store_modules` | PASS (lógica) · pantalla real: **BLOCKED** |
| Negocio: punto de venta | vitest `posService` | PASS parcial |
| Negocio: hotel (recepción/reservas) | sin pruebas automáticas propias | **NOT RUN** (riesgo medio) |
| Domiciliario: ver disponibles (solo lo necesario), aceptar, recoger, devolver, completar | db-test `test_driver_privacy`, `test_delivery_flow`, `test_release_order`, vitest | PASS |
| Domiciliario: foto de entrega (privada) | db-test `test_delivery_proof_push`, vitest `InProgressOrdersTab` | PASS (permisos) · cámara/subida real: **BLOCKED** |
| Avisos push (pantalla apagada) | vitest `pushLogic`, `pushNotifications`; db-test (suscripciones) | PASS (lógica) · envío real a celulares: **BLOCKED** |
| Administración: cuentas, soporte, errores | db-test `test_admin_delete_account`, `test_chat_reports_admin`, `test_client_errors` | PASS |
| Permisos / aislamiento entre roles | db-test `test_security_critical` (487 comprobaciones) | PASS |

## 3. Hallazgos

No hay defectos Critical ni High abiertos con evidencia. Hallazgos de riesgo medio y bajo:

| ID | Severidad | Hallazgo | Impacto | Recomendación |
|---|---|---|---|---|
| QA-01 | Media | La función `send-push` permite que un negocio vuelva a disparar «pedido listo» varias veces durante 5 minutos y cada vez avisa a todos los domiciliarios (no hay límite por pedido). | Molestia/spam a domiciliarios si un negocio repite la acción. | Después del piloto: registrar el aviso enviado por pedido y no repetirlo. |
| QA-02 | Media | El aviso de pedido listo va a **todos** los domiciliarios con avisos activos (sin zona ni «conectado»). | Con muchos domiciliarios, ruido. | Filtrar por zona/disponibilidad (backlog). |
| QA-03 | Media | No hay pruebas automáticas del flujo de hotel (recepción/reservas). | Regresiones no detectadas si el piloto incluye hoteles. | Probar a mano o excluir hoteles del piloto. |
| QA-04 | Media | `test:e2e` (humo) no corre en el CI y el entorno de pruebas es solo local; no hay entorno de pruebas separado de producción. | Cambios futuros pueden romper el flujo sin aviso. | Lote 6 pendiente (e2e con sesión en CI) y un proyecto de pruebas aparte. |
| QA-05 | Baja | `send-push` responde con `Access-Control-Allow-Origin: *`. La autenticación la valida el código (sesión obligatoria), por lo que no es explotable, pero conviene restringirlo. | Bajo. | Restringir al dominio de la app. |
| QA-06 | Baja | La función anterior `admin_set_store_modules` sigue existiendo en la base y no actualiza la lista habilitada nueva. La app ya no la usa. | Bajo; solo si alguien la invoca a mano. | Retirarla en una migración posterior. |
| QA-07 | Info | Hay 7 actualizaciones de Dependabot y 3 PR antiguos abiertos (#29, #30, #31); #33 tiene el chequeo `verificar` en rojo. No afectan a `main`. | Ninguno ahora. | No fusionar antes del piloto; revisar después. |

## 4. Riesgos residuales (requieren aceptación explícita del responsable)

1. **Base de datos sin respaldos automáticos** en el plan gratuito de Supabase (y puede pausarse por inactividad). Mitigación: plan de pago o copia manual antes del piloto.
2. **Sin entorno de pruebas separado**: las pruebas de concepto usan la base real. Mitigación: cuentas de prueba identificadas y limpieza posterior.
3. **Verificaciones solo posibles en producción/celulares** (ver sección 5): push en pantalla apagada, cámara, correo de confirmación, ubicación, mapa.
4. **Pago solo en efectivo**; no hay pasarela de pagos.
5. **Datos legales** (`VITE_LEGAL_*`) aún por completar si no se han configurado: Términos y Privacidad muestran «[POR DEFINIR]».
6. **Soporte durante el piloto**: nombrar a quien atiende errores y reportes del chat.
7. **Ubicación del domiciliario** solo se comparte con la aplicación abierta.

## 5. Lista de verificación manual para el ensayo (BLOCKED aquí)

Hacer con las 3 cuentas y dos celulares (uno Android, idealmente uno iPhone con la app agregada a la pantalla de inicio):

1. Registro de cliente nuevo desde el carrito (con correo real): llega al pago con su carrito y completa un pedido.
2. Negocio: recibe el pedido (sonido/aviso), confirma → prepara → «Listo para recogida».
3. Domiciliario: recibe el aviso con la **pantalla apagada**; abre «Disponibles»; acepta; «Ya recogí»; chatea con el cliente (el cliente también recibe aviso); toma foto y completa.
4. Comprobar en Supabase → Storage → `delivery-proofs` que quedó la foto, y que el cliente y el negocio **no** la ven.
5. Portal de administración: dejar marcados solo algunos módulos de un negocio y comprobar el menú del negocio (recargar).
6. «No puedo entregar»/devolución y cancelación del cliente (hasta «Confirmado»).
7. Venta en mostrador y, si aplica, hotel.
8. Cerrar sesión y entrar con otra cuenta en el mismo celular (no deben verse datos de la anterior; el dispositivo deja de recibir avisos de la cuenta anterior).
9. Subir logo y foto de producto desde un celular.
10. Confirmar las 24 filas `true` del verificador `docs/supabase/03_verificar_migraciones.sql`.

## 6. Limitaciones de esta validación

- No se accedió a la base ni a Vercel de producción: nada de lo anterior prueba el comportamiento real de Supabase, Realtime, Storage, correo, push (FCM/APNs), MapTiler ni la cámara.
- La base de pruebas es una **réplica del esquema** (`tools/db-test/replica.sql`); puede diferir de producción (ya se encontró deriva antes). Por eso el verificador `03` y el ensayo manual siguen siendo necesarios.
- No se midió rendimiento ni carga; no hay umbrales definidos. No se evaluó accesibilidad más allá de las comprobaciones del humo de interfaz.
- La cobertura de líneas no se midió (no hay umbral definido); la cobertura se evalúa por flujos, no por porcentaje.

## 7. Recomendación

**Proceder con la prueba de concepto** en modo controlado: pocos negocios, cuentas identificadas, soporte presente, y haciendo primero la lista de la sección 5 con las tres cuentas propias. Antes de invitar a negocios reales, aceptar o mitigar los riesgos 1, 2 y 5. Después del piloto: QA-01, QA-03, QA-04 y el Lote 6 (e2e con sesión en CI).
