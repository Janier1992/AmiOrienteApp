# Checklist del piloto · diciembre 2026

Lista corta y ordenada de lo que falta **antes de invitar a los negocios reales**. Para el recorrido completo con
cuentas de prueba y la rutina diaria, ver `docs/PILOTO.md`. Aquí no hay claves ni valores secretos: solo qué hacer, dónde
y cómo saber que quedó bien.

**Estado a 17 de diciembre de 2026 (revisado en la base real):** 3 negocios, 3 domiciliarios, 9 pedidos (6 entregados),
0 errores de la app abiertos. **Ningún negocio tiene logo ni ubicación marcada.** Avisos push: **0 dispositivos** (nunca
probados). Pago en línea: 1 intento y **0 aprobados** (nunca probado con dinero real). Veredicto actual: listo para un piloto
pequeño **solo en efectivo**; el pago en línea y los avisos con pantalla apagada requieren los puntos A4 y A5.

---

## A. Antes de invitar a cualquiera (bloqueantes)

- [ ] **A1. Copia de seguridad.** El plan gratuito de Supabase **no hace copias automáticas**.
  - Dónde: Supabase → Database → Backups (si no hay, exportar desde el SQL Editor antes de cada cambio) y decidir si se pasa a un plan con copias diarias.
  - Listo cuando: hay una copia reciente y sabes cómo restaurarla.
- [ ] **A2. Responsable de soporte.** Una persona con nombre, teléfono y horario que atiende los tickets y la rutina diaria.
  - Dónde: panel de administración → «Soporte» y «Errores de la app» (`/#/admin`).
  - Listo cuando: los negocios del piloto tienen ese contacto por escrito.
- [ ] **A3. Datos legales y revisión del abogado.**
  - Dónde: Vercel → Settings → Environment Variables → `VITE_LEGAL_NAME`, `VITE_LEGAL_NIT`, `VITE_LEGAL_ADDRESS`, `VITE_LEGAL_PHONE`, `VITE_LEGAL_EMAIL`, y volver a desplegar.
  - Listo cuando: Términos y Privacidad ya no muestran «[POR DEFINIR]» y el abogado revisó Términos, Privacidad y el contrato de licencia.
- [ ] **A4. Avisos con la pantalla apagada (push).** Ver `docs/AVISOS_PUSH.md`.
  - Dónde: Vercel → variable `VITE_VAPID_PUBLIC_KEY` (clave pública) y Redeploy; Supabase → Edge Functions → Secrets → `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
  - Prueba: cliente y domiciliario tocan «Activar avisos», bloquean la pantalla y se escriben por el chat; el negocio marca «Listo para recogida» y el domiciliario recibe el aviso. En iPhone solo con iOS 16.4+ y la app agregada a la pantalla de inicio.
  - Listo cuando: la tabla `push_subscriptions` deja de estar en 0 y los avisos llegan con la pantalla apagada.
  - A revisar: la guía pide la verificación de JWT **activada** en `send-push`, pero hoy está desactivada en Supabase; confirmar que la función valida a quien llama antes de dejarlo así.
- [ ] **A5. Prueba real del pago en línea (Wompi).** Ver `docs/PAGOS_WOMPI.md`.
  - Dónde: panel de Wompi → Desarrolladores (URL de eventos apunta a la función `wompi-webhook`); secretos solo en Supabase → Edge Functions → Secrets (nunca en el chat ni en el repositorio).
  - Prueba: compra pequeña con pago aprobado y luego reembolso desde el panel de Wompi; revisar el pedido cancelado con pago pendiente de $31.000 que quedó de las pruebas.
  - Listo cuando: el negocio recibe el pedido «Pagado en línea», `order_payments` muestra un pago `APPROVED` y el reembolso quedó hecho.
  - Mientras no se pruebe: dejar el piloto solo en efectivo.
- [ ] **A6. Cada negocio completa su ficha.** Hoy ninguno tiene logo ni ubicación.
  - Dónde: panel del negocio → Configuración → logotipo/imagen y «Ubicación exacta» (punto en el mapa).
  - Listo cuando: el negocio se ve con su imagen en el Home (si no, se muestra la ilustración por defecto) y el domiciliario ve el punto de recogida.
- [ ] **A7. Ensayo completo en celulares reales** (al menos un Android y un iPhone, con datos móviles): cliente, negocio, domiciliario y administrador.
  - Dónde: `docs/PILOTO.md` §3, incluido el «Ensayo tras la auditoría integral».
  - Listo cuando: todas las casillas de ese recorrido están marcadas y no hay errores nuevos en «Errores de la app». Borrar o marcar los pedidos y cuentas de prueba.
- [ ] **A8. La app instalada ya recibe versiones nuevas.** Cada teléfono debe abrir la app **dos veces seguidas una sola vez** (así toma la actualización automática); desde entonces se actualiza al volver a abrirla. Ver `docs/COMPATIBILIDAD.md`.

## B. Seguridad y orden (esta semana)

- [ ] **B1.** Supabase → Authentication → Sign In / Providers → Email: activar la **protección contra contraseñas filtradas**.
- [ ] **B2.** Supabase → Project Settings → Infrastructure: **actualizar la versión de Postgres** (hay parches de seguridad pendientes). Con copia de seguridad hecha (A1).
- [ ] **B3.** Borrar las funciones antiguas de Stripe que ya no se usan (`create-payment-intent`, `create-connect-account`, `create-account-link`): Supabase → Edge Functions.
- [ ] **B4.** Rutina semanal: revisar pagos con `needs_refund` (consulta en `docs/PAGOS_WOMPI.md`) y no fusionar PR de Dependabot sin revisarlos.
- [ ] **B5.** Verificador de migraciones: ejecutar `docs/supabase/03_verificar_migraciones.sql`; las **30 filas** deben salir en `true`.

## C. Contenido de Turismo

- [ ] **C1.** Cambiar las fotos de la **Casa de la Cultura** (la actual parece de Medellín) y del **Río Melcocho** (es de una ecocabaña) por fotos propias o autorizadas.
- [ ] **C2.** Conseguir las **coordenadas** de los 16 lugares para que cada uno tenga mapa.
- [ ] **C3.** Comprobar en un celular cuáles de las 16 fotos (enlaces de sitios de terceros) cargan; las que no, reemplazarlas.

## D. Durante el piloto

Rutina de 10 minutos al día (`docs/PILOTO.md` §4): «Errores de la app», «Reportes de conversaciones» y «Soporte»; anotar pedidos del día, tiempos de entrega, cancelaciones y pedidos que nadie tomó. Una vez por semana, hablar con cada negocio y con 2 o 3 domiciliarios.

**Dar el piloto por terminado** (`docs/PILOTO.md` §6): 2 semanas seguidas sin errores críticos abiertos, cancelaciones funcionando y quejas atendidas el mismo día, y los negocios quieren seguir.

**Para abrir a 20–30 negocios** además: copias de seguridad automáticas (A1), una persona de soporte con cobertura, avisos push y pago en línea probados (A4 y A5), revisión legal terminada (A3) y una prueba de carga en un proyecto de pruebas aparte.

## E. Si algo falla

| Situación | Qué hacer |
|---|---|
| Una publicación nueva rompió algo | Vercel → Deployments → la publicación anterior → **Instant Rollback**. |
| «No pudimos cargar los datos» | Seguir «Diagnóstico» en `docs/ESTADO_DEL_PROYECTO.md` (proyecto pausado, variables, red). |
| En un teléfono no aparecen los cambios | Cerrar la app desde las apps recientes y abrirla dos veces; si sigue igual, borrar la caché y los datos del sitio (se vuelve a iniciar sesión) o reinstalar la app. |
| Un pago salió mal | Panel de Wompi (reembolso) y consulta de `needs_refund` en `docs/PAGOS_WOMPI.md`; avisar al cliente. |
| Un pedido quedó sin domiciliario | Llamar al negocio y a un domiciliario conocido; anotarlo en la hoja del piloto. |
| Una cuenta debe desaparecer | Panel del administrador → «Cuentas registradas» → Eliminar (escribir el correo para confirmar). |
