# Informe de preparación para el lanzamiento — AmiOriente

Fecha: diciembre de 2026. Alcance: auditoría integral (Lotes 0–5) sobre la versión desplegada en `https://ami-oriente-app.vercel.app`.
Método: lectura del código y de la base de datos real (consultas de solo lectura que ejecutó el responsable), pruebas
automáticas y pruebas de base de datos sobre una réplica local con las políticas reales de producción.

## Veredicto
| Nivel | Estado | Confianza |
|---|---|---|
| Listo técnicamente para **staging** / pruebas internas | **Sí** | Alta: lint, 505 pruebas, compilación, 0 alertas de seguridad en dependencias de producción, pruebas de base de datos y humo en navegador en verde |
| Listo para **pruebas de aceptación del negocio** (ensayo con cuentas reales) | **Sí, con el ensayo completo pendiente** | Media: las pruebas usan una réplica y un Supabase simulado; falta recorrer el flujo real después de los cambios |
| **Recomendado para producción** con negocios reales | **Todavía no**: cuando se cierre el P0 de `docs/BACKLOG.md` | — |

No se declara «libre de errores» ni «totalmente seguro»: la evidencia cubre lo descrito abajo y nada más.

## Qué se encontró y qué se cerró
| Severidad | Hallazgo | Estado |
|---|---|---|
| Crítica | Un domiciliario podía cerrar su entrega con un UPDATE directo y generar su pago del 70 % sin entregar nada | **Cerrado** (Lote 1; la tabla `deliveries` ya no admite escrituras por la API) |
| Alta | El negocio podía editar montos, saltar estados o cancelar sin reponer stock; el cliente podía crear pedidos con total propio | **Cerrado** (Lotes 1 y 2: máquina de estados en la base, historial, `create_order` como única vía) |
| Alta | Un negocio podía restar stock de otro y dejarlo negativo; no existían restricciones de stock/estado | **Cerrado** (Lote 1: validación de tienda, `CHECK`s) |
| Alta | El pedido salía sin ubicación; el mapa del domiciliario no tenía punto | **Cerrado** (Lote 3: «Usar mi ubicación actual») |
| Alta | El domiciliario no podía leer su pedido «En curso» (pantallas vacías) | **Cerrado** (Lote 4) |
| Media | El domiciliario veía dirección, coordenadas y total de todos los pedidos listos antes de aceptar | **Cerrado** (Lote 4: solo tienda, zona, domicilio y ganancia) |
| Media | Cupos de cupones ajenos podían agotarse; cupones legibles sin sesión | **Cerrado** (Lote 4) |
| Media | El logo no se podía subir; dueños con 2 negocios y equipo no podían subir fotos; bucket sin límites | **Cerrado** (Lote 4b) |
| Media | Pedido duplicado por reintento o doble toque | **Cerrado** (Lote 3: clave anti-duplicado) |
| Media | Pedidos y perfiles guardados en la caché del navegador sin limpiarse; sin 404; íconos de terceros | **Cerrado** (Lote 5) |
| Media | Eventos en vivo de `deliveries` y notificaciones nunca llegaban; faltaban índices | **Cerrado** (Lote 4b) |

## Evidencia (resultados reales)
| Prueba | Resultado | Comando |
|---|---|---|
| Lint | APROBADA | `npm run lint` |
| Pruebas unitarias y de componentes | APROBADA (505) | `npm test` |
| Compilación de producción | APROBADA | `npm run build` |
| Dependencias de producción | APROBADA (0 alertas) | `npm audit --omit=dev` |
| Base de datos: seguridad, estados, pedidos, entregas, Storage, cupones, cuentas | APROBADA (réplica local) | `bash tools/db-test/run.sh` |
| Humo en navegador real (CSP, rutas, móvil 390 px, 404) | APROBADA (29/29) | `npm run test:e2e` |
| Migraciones aplicadas en el Supabase real | APROBADA (21/21 `true`) | `docs/supabase/03_verificar_migraciones.sql` (lo ejecutó el responsable) |
| Revisión de políticas de la base real | APROBADA (lectura) | `docs/supabase/05b_auditoria_en_una_consulta.sql` (lo ejecutó el responsable) |
| Flujo completo con cuentas reales tras los cambios | **NO EJECUTADA** | Pendiente: ensayo de `docs/PILOTO.md` |
| Recorridos con sesión simulada en CI (Lote 6) | **NO EJECUTADA** | Pendiente |
| Pruebas de carga y de concurrencia en la base real | **NO EJECUTADA** (no hay staging) | — |
| Restauración de una copia de seguridad | **NO EJECUTADA** | — |
| Mapas con la llave real de MapTiler y correo de recuperación real | **BLOQUEADA** desde este entorno (sin acceso a esos servicios) | Verificar en el ensayo |

## Riesgos residuales
1. **Base de datos de producción sin staging:** las vistas previas de Vercel usan la base real; cualquier prueba de carga habría que hacerla sobre producción.
2. **Copias de seguridad:** el plan gratuito de Supabase no las hace y pausa proyectos inactivos. Confirmar el plan.
3. **Pago solo en efectivo:** el cobro y la liquidación al domiciliario son manuales (el negocio marca las liquidaciones pagadas).
4. **Ubicación del domiciliario:** requiere la app abierta; con la pantalla apagada se pausa (se mitiga con el bloqueo de pantalla).
5. **Sin distancia aproximada:** las tiendas no guardan coordenadas.
6. **Datos legales:** `VITE_LEGAL_*` y la revisión del abogado siguen pendientes (Ley 1581, seguridad social de repartidores).
7. **Pruebas sin sesión real:** los flujos con sesión solo se han probado en la réplica local y con componentes simulados.

## Decisiones que debe tomar el responsable del producto
1. ¿Cuánto tiempo puede un pedido estar «Listo para recogida» sin domiciliario antes de avisar al negocio?
2. ¿El cliente puede cancelar después de «Confirmado»? (hoy: no; solo el negocio, con motivo).
3. ¿La ubicación del cliente en el checkout debe ser obligatoria? (hoy: opcional).
4. Comisión, servicio y envío: ¿fijos o configurables por negocio?
5. ¿Los cupones deben ser privados (por código) o promociones visibles?

## Criterios para recomendar producción
- [ ] Ensayo completo con las tres cuentas sin errores en «Errores de la app».
- [ ] Plan de Supabase de pago con copias automáticas (o copia manual vigente) y una restauración probada.
- [ ] `VITE_LEGAL_*` completos y textos legales revisados por un abogado.
- [ ] Responsable de soporte nombrado.
- [ ] Lote 6 (pruebas con sesión en CI) o, como mínimo, un segundo ensayo completo tras el último cambio.
