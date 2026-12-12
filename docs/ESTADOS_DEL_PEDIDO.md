# Estados del pedido y de la entrega

Fuente de verdad: la base de datos (`database_updates/20261023_orders_state_machine.sql`). La pantalla solo decide
qué botones mostrar (`src/lib/orderRules.js`: `nextStoreStatuses`, `orderChannel`); el servidor rechaza todo lo demás.
Última revisión: diciembre de 2026.

## Dos tipos de pedido (`orders.channel`)
| Canal | Qué es | Quién lo crea |
|---|---|---|
| `domicilio` | Pedido de un cliente desde el carrito, entregado por un domiciliario | Solo la función `create_order` |
| `mostrador` | Venta de punto de venta, mesa o reserva de hotel que registra el negocio | El negocio, directo (el servidor fuerza el canal) |

## Estados del pedido (`orders.status`)
`Esperando pago` (solo pago en línea) → `Pendiente`; `Pendiente de pago en efectivo` (o `Pendiente` / `Nuevo`) → `Confirmado` → `En preparación` → `Listo para recogida` → `En curso` → `Entregado`; y `Cancelado`.

| De → A | Quién | Cómo |
|---|---|---|
| (nuevo) → Esperando pago | Cliente | `create_order` con pago en línea (Wompi): reserva el stock; **solo lo ve su cliente** (el negocio y los domiciliarios no) |
| Esperando pago → Pendiente | Servidor | Wompi aprueba el pago (`wompi_apply_transaction`, por webhook o confirmación al volver). Desde aquí el negocio lo ve y lo confirma |
| Esperando pago → Cancelado | Cliente o automático | El cliente lo cancela (`cancel_order`) o pasan 30 minutos sin pago (`cancel_stale_unpaid_orders`); se repone el stock |
| (nuevo) → Pendiente de pago en efectivo | Cliente | `create_order` (valida tienda, stock, dirección, ubicación, método de pago; recalcula precios) |
| Pendiente → Confirmado → En preparación → Listo para recogida | Negocio (dueño o equipo) | Pantalla «Pedidos» → `set_order_status` (o UPDATE directo solo del estado; el servidor valida la transición) |
| Listo para recogida → En curso | Domiciliario | `accept_order` (exige declaración firmada y foto) |
| En curso → Entregado | Domiciliario | `update_delivery_status('Entregado')` |
| En curso → Listo para recogida / En preparación | Domiciliario | `release_order` («No puedo entregar»; vuelve a «En preparación» si ya había recogido) |
| Confirmado (o antes) → Cancelado | Cliente | `cancel_order` (repone el stock) |
| Hasta «Listo para recogida» → Cancelado | Negocio (con motivo) | `set_order_status('Cancelado')` → `cancel_order` |
| Mostrador: cualquier avance → Entregado | Negocio | `set_order_status` (solo en canal `mostrador`) |

Reglas del servidor (verificadas con pruebas en `tools/db-test/test_state_machine.sql`):
- Solo se avanza; nunca se retrocede el estado por la API.
- En un pedido a domicilio el negocio **solo puede cambiar el estado**: no toca totales, envío, descuento ni dirección.
- «En curso» y «Entregado» de un domicilio no se marcan a mano: solo por las funciones del domiciliario.
- Un pedido «En curso» o «Entregado» no se cancela.
- Todo cambio de estado queda en `order_status_history` (quién, cuándo, estado anterior y nuevo, motivo).
- Los estados válidos están además restringidos por `CHECK` (`orders_status_valid`, `deliveries_status_valid`).

## Estados de la entrega (`deliveries.status`)
`Buscando` (libre, tras una devolución) → `Asignado` → `Recogido` → `En camino` → `Entregado`.
- La entrega **solo se escribe** con `accept_order`, `update_delivery_status` y `release_order`; la API no permite INSERT/UPDATE directo.
- `update_delivery_status` exige que el pedido esté «En curso», que la entrega sea de quien llama y que el estado avance.
- Al pasar a `Entregado` un disparador crea la liquidación (`delivery_payouts`) = 70 % del costo de envío del pedido.
- La pantalla del domiciliario registra «Ya recogí el pedido» (`Recogido`) antes de «Completar».

## Concurrencia e idempotencia
- Dos domiciliarios no pueden aceptar el mismo pedido: bloqueo de fila + `UNIQUE(order_id)` + `ON CONFLICT`.
- Un reintento del checkout con la misma clave (`client_key`) devuelve el pedido ya creado: no duplica pedido, stock ni cupón.
- `create_order` bloquea los productos en orden fijo (evita bloqueos cruzados) y rechaza vender más de lo que hay.

## Decisiones de producto pendientes
- Tiempo máximo que un pedido puede quedar «Listo para recogida» sin domiciliario, y qué pasa después (hoy: nada automático).
- Política de cancelación después de «En preparación» (hoy: solo el negocio, con motivo).
- Comisión y costo de envío: hoy son constantes en `src/lib/constants.js` y `create_order` (servicio $2.000, envío base $4.000, 70 % para el domiciliario). Pasarlas a configuración cuando se definan por negocio.
