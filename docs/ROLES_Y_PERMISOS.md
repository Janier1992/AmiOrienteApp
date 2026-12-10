# Roles y permisos (qué puede hacer cada perfil)

Los permisos los imponen las políticas RLS y las funciones de la base de datos, no la pantalla. El rol vive en
`profiles.role` (`cliente`, `tienda`, `domiciliario`, `admin`); un disparador impide que alguien se lo cambie.
`user_metadata.role` del navegador solo decide qué pantalla mostrar: ninguna política lo usa.
Última revisión: diciembre de 2026 (tras las migraciones hasta `20261026`).

| Recurso | Cliente | Negocio (dueño / equipo) | Domiciliario | Administrador |
|---|---|---|---|---|
| Pedidos (`orders`) | Lee los suyos. Crea con `create_order`; cancela con `cancel_order` | Lee y avanza el estado de los de su negocio; en mostrador también crea y cierra ventas | **No lee la tabla**. Ve la lista de disponibles (`get_available_orders`) y, tras aceptar, su pedido (`get_my_active_delivery`) | Todo |
| Datos del cliente (dirección, ubicación, teléfono) | Los suyos | Los de los clientes de su negocio | Solo tras aceptar: dirección y ubicación del pedido; teléfono con `get_order_customer_contact` | Todo |
| Entregas (`deliveries`) | Lee las de sus pedidos | Lee las de su negocio | Lee las suyas; **no escribe** (solo funciones) | Todo |
| Ubicación en vivo | Ve a su domiciliario mientras el pedido está «En curso» | — | Envía la suya con una entrega en curso | — |
| Productos, categorías | Lee | Crea, edita y borra los de su negocio (el equipo también) | Lee | Todo |
| Imágenes (Storage) | Lee (público) | Sube, cambia y borra en la carpeta de su negocio (dueño y equipo) | Lee | — |
| Cupones | Ve los vigentes con sesión; los aplica al pagar | Gestiona los de su negocio | — | Todo |
| Equipo, plan, pagos del negocio | — | Solo el dueño (el equipo no) | — | Cambia planes y suspende negocios |
| Liquidaciones (`delivery_payouts`) | — | Ve y marca pagadas las de su negocio | Ve las suyas | Todo |
| Chat del pedido | Participa | — | Participa (con el pedido asignado) | Ve los reportados |
| Cuentas | Su perfil | Su perfil | Su perfil, declaración y foto | Lista y **elimina cuentas** (no la suya ni otro admin) |

## Lo que ningún perfil puede hacer (comprobado con pruebas de base de datos)
- Cambiar su propio rol o el de otro.
- Crear un pedido con total propio o editar el pedido de un cliente fuera de las funciones.
- Marcar «Entregado» una entrega a mano (ni el negocio en domicilio, ni el domiciliario por UPDATE directo).
- Leer pedidos de otro cliente o de otro negocio; modificar productos, imágenes o cupones de otro negocio.
- Meter en un pedido un producto de otra tienda ni dejar el stock negativo.
- Gastar cupos de cupones ajenos llamando a `redeem_discount`.
- Ver los datos del cliente antes de aceptar el pedido (el domiciliario).
- Subir archivos que no sean JPG/PNG/WebP, ni más de 5 MB, ni fuera de la carpeta de su negocio.

## Lo que sigue siendo público por diseño
- Directorio de negocios, productos y turismo (lectura sin sesión).
- Las funciones de registro de la declaración del domiciliario y de registro de errores aceptan visitantes (con topes antiabuso).
- Los cupones vigentes los ve cualquier persona con sesión (pestaña «Cupones»). Si se quieren cupones privados, hay que rediseñar esa pestaña.

## Aún por verificar con la base real
- El comportamiento exacto de las políticas de tablas que no están en `database_updates/` (`wishlist`, `user_addresses`, `user_payment_methods`). Los scripts `docs/supabase/05_auditoria_politicas.sql` y `05b_auditoria_en_una_consulta.sql` permiten revisarlo.
