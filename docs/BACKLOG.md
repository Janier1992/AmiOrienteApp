# Backlog priorizado (tras la auditoría integral de diciembre de 2026)

Prioridad: **P0** antes de invitar negocios reales · **P1** durante el piloto · **P2** después del piloto.
Cada fila indica el criterio de cierre. Lo hecho en los Lotes 0–5 está en `docs/INFORME_PREPARACION_LANZAMIENTO.md`.

## P0 — Antes de abrir el piloto
| # | Tarea | Por qué | Criterio de cierre |
|---|---|---|---|
| 1 | Ensayo completo con las tres cuentas sobre la versión desplegada (`docs/PILOTO.md`, sección 3) | Las pruebas automáticas usan una réplica local y un Supabase simulado: nada probó el flujo real | Lista de comprobación completa sin errores en «Errores de la app» |
| 2 | Confirmar el plan de Supabase y tener copia de seguridad | El plan gratuito no hace copias y pausa proyectos inactivos | Plan de pago activo o copia manual descargada antes de cada migración |
| 3 | Completar `VITE_LEGAL_*` en Vercel y revisión del abogado de Términos, Privacidad y declaración del domiciliario | Hoy muestran «[POR DEFINIR]» | Textos con datos reales, firmados por el abogado |
| 4 | Una persona responsable de soporte y de revisar «Errores de la app» a diario | Sin dueño, los fallos del piloto no se atienden | Nombre y horario acordados |

## P1 — Durante el piloto
| # | Tarea | Detalle | Criterio de cierre |
|---|---|---|---|
| 5 | Ubicación de cada tienda (latitud/longitud) | Hoy las tiendas solo guardan dirección escrita: no hay distancia aproximada para el domiciliario ni punto de recogida en el mapa | Campo en la configuración del negocio, `pickup_coords` en la entrega y distancia en «Disponibles» |
| 6 | Servicios que devuelven lista vacía ante un error | La pantalla no distingue «no hay datos» de «falló la carga» (admin, soporte, historial…) | Los servicios lanzan el error y la pantalla ofrece «Reintentar» (patrón de `clientErrorService`) |
| 7 | Descuento de stock de las variantes de ropa (`product_variations`) | `create_order` solo descuenta el stock general | Prueba de base de datos: comprar una talla descuenta esa talla |
| 8 | Límite de pedidos por cliente (anti-abuso) | Sin tope, una cuenta puede crear muchos pedidos | Tope configurable y mensaje claro |
| 9 | «Eliminar pedido» no funciona en producción | No hay política DELETE en `orders`; la pantalla dice «eliminado» y no lo está | Quitar el botón o crear una función que lo permita con historial |
| 10 | Pedido «Listo para recogida» sin domiciliario | No hay tiempo máximo ni aviso | Decisión de producto y aviso al negocio pasado el tiempo |
| 11 | Pruebas de punta a punta con sesión (Lote 6) | El humo en navegador solo cubre rutas públicas y la 404 | Recorridos de cliente, negocio y domiciliario en CI, con casos negativos |

## P2 — Después del piloto
| # | Tarea | Detalle |
|---|---|---|
| 12 | Entorno de pruebas (staging) separado | Las vistas previas de Vercel usan la base de producción; permitiría pruebas de carga y de concurrencia reales |
| 13 | Pasarela de pagos en línea | Hoy solo efectivo; ver `docs/comercial/` y la consulta de pagos. `create_order` ya tiene una lista de métodos permitidos |
| 14 | Unificar los dos sistemas de carrito (`cartStore.js` y `createCartSlice.js`) | Duplicación; riesgo de que se desalineen |
| 15 | Unificar las 6 vistas de producto y las 3 pantallas de login | Código casi duplicado |
| 16 | Comisión, envío y servicio como configuración (no constantes) | Están en `src/lib/constants.js` y dentro de `create_order` |
| 17 | Bitácora de acciones del administrador | Suspender negocios, cambiar planes y eliminar cuentas no dejan rastro (eliminar cuentas lo hace a propósito) |
| 18 | Revisar `stores` legible por visitantes (incluye `stripe_connect_id`) y negocios nuevos sin moderación | Exposición menor mientras no haya pagos en línea |
| 19 | Consolidar `database_updates/` en una migración base; probar una restauración completa | Hoy hay unos 50 archivos y la restauración no está probada |
| 20 | Actualizar herramientas de desarrollo (Vite 4 → 5+, ESLint 8 → 9) | Alertas solo en desarrollo; versión mayor |
| 21 | App nativa o servicio en segundo plano para la ubicación del domiciliario | La ubicación se pausa con la pantalla apagada (se mitiga con el bloqueo de pantalla) |
| 22 | Cupones privados (hoy son promociones visibles a quien tiene sesión) | Requiere rediseñar la pestaña «Cupones» |
