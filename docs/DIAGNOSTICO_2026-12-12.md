# Diagnóstico técnico previo a la prueba de concepto (2026-12-12)

Fuentes (solo lectura): tabla `client_errors` (lo que ve el panel «Errores de la app»), funciones y datos de la base de producción, registros de Supabase de las últimas 24 h y avisos del asesor de seguridad.

## Errores de la app (14 grupos, 31 ocurrencias)
| Error | Veces | Causa | Estado |
|---|---|---|---|
| `Failed to fetch dynamically imported module` (checkout, paneles de tienda, cliente y admin, recuperar contraseña) | 9 | Teléfono/navegador con una versión vieja de la app tras un despliegue: pide un archivo que ya no existe | Corregido en el PR 62 (reintento + recarga única + «Reintentar») |
| `Cannot read properties of null (reading 'id')` | 5 | Al **cerrar sesión**, `CustomerDashboard` se dibujaba con `user = null` | Corregido (PR de esta rama) con prueba que reproduce el error |
| `Invalid LatLng object: (undefined, undefined)` en `/cliente/dashboard` | 2 | El mapa de seguimiento recibió coordenadas vacías (p. ej. al completarse la entrega) y Leaflet lanza error | Corregido: coordenadas validadas en `OrderTrackingMap` y `DeliveryMap` |
| `Rejected` (registro del service worker) | 3 | Navegadores automatizados de pruebas; sin información útil | Se ignora en el registro de errores |

## Base de datos (producción)
- Funciones críticas presentes (`create_order`, `accept_order`, `update_delivery_status`, `release_order`, `cancel_order`, `set_order_status`, `get_available_orders`, `post_delivery_photo_message`, `get_my_delivery_detail`, `admin_*`, `wompi_register_payment`, etc.).
- 4 pedidos (2 entregados, 2 cancelados), 2 negocios activos, 0 productos con stock negativo, 0 cuentas sin perfil, 0 entregas incoherentes.
- Registros de la API y de Postgres: sin respuestas 4xx/5xx ni errores de Postgres en 24 h.
- La última entrega se completó sin llamadas de subida de foto (no hubo `save_delivery_proof`): el teléfono ejecutaba una versión de la app sin esa función o se eligió «Completar sin foto».

## Asesor de seguridad de Supabase (sin cambios hechos)
- `rls_enabled_no_policy` en `client_errors` y `push_subscriptions`: es a propósito (solo se accede por funciones del servidor).
- Funciones `SECURITY DEFINER` ejecutables por `anon`: son triggers o funciones usadas por políticas / formularios públicos (declaración de domiciliario, registro de errores); ya estaban evaluadas.
- Pendientes recomendados antes de operar en serio: actualizar la versión de Postgres (parches de seguridad), reducir la expiración del OTP de correo y activar la protección de contraseñas filtradas (requiere plan Pro), y activar copias de seguridad.
