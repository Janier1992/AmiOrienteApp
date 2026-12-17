# Guía del piloto cerrado

Qué hacer antes de llevar AmiOriente a campo, cómo recorrerla con cuentas reales y qué
revisar cada día mientras dura el piloto. Complementa `docs/ESTADO_DEL_PROYECTO.md`
(qué funciona) y el plan de implementación (fases 0 a 5).

Alcance del piloto: unos pocos negocios conocidos, sus domiciliarios y clientes invitados, con pago
en efectivo. El pago en línea con Wompi y los avisos con la pantalla apagada se ofrecen solo después
de probarlos (ver `docs/CHECKLIST_PILOTO_2026-12.md`, puntos A4 y A5).

> **Lista corta y actualizada de lo que falta antes de invitar a nadie:** `docs/CHECKLIST_PILOTO_2026-12.md`.

---

## 1. Base de datos (Supabase → SQL Editor)

1. Haz una copia de seguridad (Database → Backups) antes de tocar nada.
2. Ejecuta `docs/supabase/03_verificar_migraciones.sql` (solo lectura). Cada fila dice
   `true` si esa migración ya está aplicada.
3. Aplica **en orden** las que salgan en `false`. Cada script es idempotente: si dudas,
   ejecutarlo otra vez no hace daño.

   | Orden | Archivo en `database_updates/` | Qué habilita |
   |---|---|---|
   | 9 | `20261015_order_chat.sql` | Chat cliente–domiciliario |
   | 10 | `20261016_chat_reports_admin.sql` | Reportes del chat en el panel del administrador |
   | 11 | `20261017_driver_contact_and_location.sql` | Botón «Llamar» y borrado de la ubicación al terminar |
   | 12 | `20261018_client_error_log.sql` | Registro de errores de la app («Errores de la app» en el panel del administrador) |
   | 13 | `20261019_client_error_log_hardening.sql` | Cupo propio para visitantes sin sesión y ruta sin fragmento (revisión de seguridad); ejecutar **después** de la 12 |
   | 14 | `20261020_drivers_only_see_ready_orders.sql` | Los domiciliarios solo ven y aceptan pedidos «Listo para recogida» |
   | 15 | `20261021_release_order.sql` | El domiciliario puede devolver un pedido «En curso» al negocio («No puedo entregar») |
   | 17 | `20261022_admin_delete_account.sql` | «Cuentas registradas» en el panel del administrador: eliminar una cuenta por completo (acceso, negocios, pedidos y datos), sin dejar registro |
   | 18 | `20261023_orders_state_machine.sql` | Seguridad de pedidos y entregas: el negocio solo avanza el estado por transiciones válidas, el cliente solo crea/cancela con las funciones, el domiciliario no puede cerrar una entrega a mano, y el stock no puede quedar negativo. Historial de cambios de estado. **Hacer copia de seguridad antes.** |
   | 19 | `20261024_create_order_hardening.sql` | El pedido del cliente se valida más (tienda suspendida, dirección, ubicación, cantidades) y un reintento no lo duplica. **Aplicar ANTES de desplegar la versión nueva de la app.** |
   | 20 | `20261025_driver_privacy_and_coupons.sql` | Antes de aceptar, el domiciliario ve solo tienda, zona, valor del domicilio y su ganancia (la dirección y los datos del cliente llegan al aceptar); sus pantallas «En curso» e «Historial» se sirven por funciones propias; los cupones solo los ven clientes con sesión y nadie puede gastar cupos ajenos. **Aplicar y fusionar el PR enseguida: la app nueva necesita las funciones.** |
   | 21 | `20261026_storage_realtime_indexes.sql` | Subir el logo y las fotos de productos (dueños con varios negocios y equipo incluidos), límite de 5 MB y solo JPG/PNG/WebP, avisos en vivo de entregas y notificaciones, e índices |
   | 22 | `20261027_delivery_proof_and_push.sql` | Foto de entrega (evidencia privada) y avisos push con la pantalla apagada; ver `docs/AVISOS_PUSH.md` |
   | 23 | `20261028_admin_set_store_modules.sql` | El administrador guarda los módulos visibles de cada negocio con una función segura (antes el cambio podía perderse sin avisar) |
   | 24 | `20261029_store_enabled_modules.sql` | El administrador marca los módulos que necesita cada negocio y solo esos aparecen en su menú; el portal lista exactamente lo que puede mostrar el menú de su tipo de negocio |
   | 25 | `20261030_wompi_payments.sql` | Pago en línea con Wompi junto al efectivo: el pedido pagado en línea aparece al negocio solo cuando Wompi aprueba el pago; ver `docs/PAGOS_WOMPI.md` (incluye secretos y funciones a desplegar) |

   Las anteriores (1 a 8) se listan en `docs/ESTADO_DEL_PROYECTO.md`.
4. Activa la extensión **pg_cron** (Database → Extensions) y vuelve a ejecutar
   `20261015_order_chat.sql` y `20261018_client_error_log.sql`: así quedan programados
   los borrados automáticos de chats y errores a los 30 días. La última fila del verificador
   (pg_cron) debe salir en `true`.
5. Vuelve a ejecutar el verificador: las 30 filas deben salir en `true`.

> Las pruebas de `tools/db-test/` usan una base de prueba con datos inventados. **No**
> se ejecutan en el Supabase real: borran y crean registros de prueba.

## 2. Configuración

**Supabase → Authentication → URL Configuration**
- *Site URL*: la dirección pública de la app (la de Vercel o el dominio propio).
- *Redirect URLs*: `https://TU-DIRECCION/**` (con los dos asteriscos). Sin esto, los correos de
  confirmación y de recuperar contraseña llevan a una dirección vieja o son rechazados.

**Supabase → Authentication → Emails (plantillas)** — recomendado para el piloto. Algunos programas de correo
(Gmail, Outlook, antivirus) «abren» los enlaces para revisarlos y los **gastan antes de que la persona los use**: entonces
la app dice que el enlace venció. Con estas plantillas el enlace solo se valida cuando la persona toca el botón en la app.
- *Reset Password* (asunto: «Restablece tu contraseña · AmiOriente»):
  ```html
  <h2>Restablece tu contraseña</h2>
  <p>Recibimos una solicitud para cambiar la contraseña de tu cuenta de AmiOriente.</p>
  <p><a href="{{ .SiteURL }}#/actualizar-contrasena?token_hash={{ .TokenHash }}&type=recovery">Crear nueva contraseña</a></p>
  <p>El enlace sirve una sola vez y vence en 1 hora. Si no fuiste tú, ignora este mensaje.</p>
  ```
- *Confirm signup* (asunto: «Confirma tu cuenta · AmiOriente»):
  ```html
  <h2>Confirma tu cuenta</h2>
  <p><a href="{{ .SiteURL }}#/auth/confirm?token_hash={{ .TokenHash }}&type=signup">Confirmar mi cuenta</a></p>
  <p>Si no creaste una cuenta en AmiOriente, ignora este mensaje.</p>
  ```
  `{{ .SiteURL }}` debe ser exactamente la *Site URL* de arriba (termina en `/`).
- Revisa en *Authentication → Sign In / Providers → Email* que *Email OTP Expiration* sea de **3600** segundos (1 hora).
- El correo integrado de Supabase permite muy pocos envíos por hora: para registrar varias cuentas el mismo día, configura
  un proveedor de correo propio (*Authentication → SMTP Settings*) o confirma las cuentas a mano durante el piloto.

**Cuentas de prueba que hay que repetir**: si borras negocios o perfiles en las tablas, la cuenta de acceso sigue existiendo y
el correo «ya está registrado». Bórrala en *Authentication → Users* (selecciona el usuario → Delete user); su perfil se borra con ella.

**Vercel → Settings → Environment Variables** (luego, volver a desplegar: se leen al compilar)
- `VITE_MAPTILER_KEY`: llave de MapTiler, **restringida a tu dominio** en el panel de MapTiler. Sin ella los mapas usan
  OpenStreetMap, que solo sirve para pruebas (ver `src/lib/maps/config.js`).
- `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` del proyecto vigente.
- `VITE_LEGAL_NAME`, `VITE_LEGAL_NIT`, `VITE_LEGAL_ADDRESS`, `VITE_LEGAL_PHONE`,
  `VITE_LEGAL_EMAIL`. Mientras falten, Términos y Privacidad muestran «[POR DEFINIR]».
- Deja activada la opción *Automatically expose System Environment Variables*: con ella
  cada error registrado lleva la versión (commit) en la que ocurrió.

**Cuenta de administrador**: en Supabase → Table Editor → `profiles`, la cuenta de quien
administre debe tener `role = admin`.

## 3. Recorrido con cuentas reales (antes de invitar a nadie)

Hazlo en celulares reales (al menos un Android y un iPhone) con datos móviles, no solo wifi.
Marca cada paso; si algo falla, revisa «Errores de la app» en el panel del administrador.

**Negocio**
- [ ] Registrarse, confirmar el correo e iniciar sesión: abre el panel del negocio.
- [ ] Completar el perfil (horario, dirección, teléfono) y crear 3 productos con foto y stock.
- [ ] Configurar Envíos e Impuestos.
- [ ] Al llegar un pedido: suena el aviso, aparece el contador y se puede confirmar y marcar «Listo para recogida».
- [ ] Si un domiciliario devuelve un pedido: llega un aviso con el motivo (y, si ya lo había recogido, hay que marcarlo «Listo» al tenerlo de vuelta).

**Domiciliario**
- [ ] Registrarse, firmar la declaración y tomarse la foto.
- [ ] Conectarse: ve los pedidos listos y acepta uno.
- [ ] Con la entrega en curso aparece el aviso verde «La pantalla se mantiene encendida». Si sale el aviso amarillo, ese celular no lo permite: debe dejar la app abierta.
- [ ] «Llamar» marca el teléfono del cliente; el chat envía y recibe mensajes.
- [ ] Marcar recogido y entregado: el pedido pasa a «Entregado» y la ubicación deja de enviarse.
- [ ] «No puedo entregar»: en un pedido en curso, elegir el motivo y devolverlo. Sin haberlo recogido vuelve a «Listo para recogida» (otro domiciliario lo toma); si ya lo tenía, queda «En preparación» y el negocio lo marca «Listo» al recibirlo. El negocio ve el aviso con el motivo.

**Cliente**
- [ ] Navegar como invitado, agregar al carrito, iniciar sesión y conservar el carrito.
- [ ] Hacer el pedido: el total coincide con el resumen (productos, envío, impuestos).
- [ ] Ver el pedido en vivo: foto, nombre y placa del domiciliario, y su posición en el mapa.
- [ ] Escribir por el chat y reportar una conversación de prueba.
- [ ] Cancelar un segundo pedido antes de que el negocio empiece a prepararlo (hasta «Confirmado»): el inventario vuelve.

**Administrador**
- [ ] Entrar a `/#/admin`: ver negocios, declaraciones de domiciliarios, soporte, reportes del chat y errores de la app.
- [ ] Resolver el reporte de prueba con una nota.
- [ ] Suspender y reactivar un negocio, y cambiar los módulos que ve (ya no hay planes: todo es por comisión del 12 %).

**Ensayo tras la auditoría integral (versión de diciembre)** — hazlo una vez más, completo, antes de invitar a nadie
- [ ] Cliente: pide con dirección completa y **«Usar mi ubicación actual»**; el total mostrado coincide con el del pedido.
- [ ] Cliente: toca «Reintentar»/pide dos veces seguidas el mismo carrito y confirma que **no** se crean dos pedidos.
- [ ] Negocio: en «Pedidos» solo aparecen los pasos válidos (confirmar → preparación → listo); en un domicilio no hay «Entregado».
- [ ] Domiciliario: en «Disponibles» ve tienda, zona, domicilio y «Ganas $…» (sin dirección ni nombre del cliente); al aceptar ve la dirección y el mapa con el punto.
- [ ] Domiciliario: «Ya recogí el pedido» y luego «Completar»; el cliente y el negocio ven «Entregado».
- [ ] Negocio: una venta de punto de venta queda «Entregada» directamente; una reserva de hotel hace check-in y check-out.
- [ ] Negocio: sube el logo y una foto de producto desde el celular (acepta fotos de varios MB; rechaza GIF/PDF con un mensaje claro).
- [ ] Un cupón creado por el negocio se aplica en el checkout.
- [ ] Cerrar sesión y entrar con otra cuenta en el mismo teléfono: no queda nada de la anterior.
- [ ] Una dirección inexistente (`/#/esto-no-existe`) muestra «No encontramos esa página».

Al terminar, borra los pedidos y las cuentas de prueba o márcalos claramente.

## 4. Durante el piloto: rutina diaria (10 minutos)

1. Panel de administración → **Errores de la app**: lo nuevo desde ayer. Un error que
   afecta a varias personas o a la compra es prioridad del día.
2. **Reportes de conversaciones** y **Soporte**: responder y resolver.
3. Anotar en una hoja: pedidos del día, tiempo desde el pedido hasta la entrega,
   cancelaciones (y por qué), pedidos que nadie tomó y llamadas de soporte.
4. Una vez por semana: hablar 10 minutos con cada negocio y con 2 o 3 domiciliarios.

## 5. Si algo sale mal

| Situación | Qué hacer |
|---|---|
| La app no carga datos («No pudimos cargar…») | Seguir «Diagnóstico» en `docs/ESTADO_DEL_PROYECTO.md` (proyecto pausado, variables, red). |
| Una publicación nueva rompió algo | Vercel → Deployments → la publicación anterior → *Instant Rollback*. Luego se corrige con calma. |
| El cliente no ve al domiciliario en el mapa | Pedir al domiciliario que deje la app abierta y la pantalla encendida (el aviso del panel lo indica). |
| Un pedido quedó sin domiciliario | Llamar al negocio y a un domiciliario conocido; anotarlo en la hoja del piloto. Si un domiciliario no puede entregar, usa «No puedo entregar» (el pedido vuelve al negocio). |
| Una cuenta de prueba (o una que lo pide) debe desaparecer del todo | Panel del administrador → **Cuentas registradas** → *Eliminar* → escribir el correo para confirmar. Borra la cuenta, su negocio, pedidos y datos, y libera el correo. No se puede deshacer. Si tiene pedidos sin terminar, pide confirmar de nuevo. Las fotos de productos subidas a Storage no se borran solas. |
| Sospecha de cuenta comprometida o abuso | Bloquear la cuenta desde Supabase → Authentication, guardar la evidencia y avisar a soporte. |

## 6. Cuándo dar el piloto por terminado

- 2 semanas seguidas sin errores críticos abiertos (que impidan comprar, aceptar o entregar).
- Cancelaciones funcionando y quejas atendidas el mismo día.
- Los negocios quieren seguir usándola.

Con eso, el siguiente paso es la pasarela de pagos (fase 2 del plan) y abrir a más negocios.
