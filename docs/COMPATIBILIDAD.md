# Compatibilidad de dispositivos y navegadores

AmiOriente es una aplicación web (PWA): funciona desde el navegador en cualquier dispositivo, sin instalar nada de una tienda.

## Navegadores y sistemas soportados
| Dispositivo | Mínimo | Notas |
|---|---|---|
| iPhone / iPad | **iOS / iPadOS 14** con Safari (o Chrome, Firefox, Edge en iOS: todos usan el motor de Safari) | Con iOS más antiguo se muestra «Actualiza tu navegador». |
| Android | **Chrome 90** (o Firefox 90 / Edge 90 / Samsung Internet equivalente) | Instalable desde el menú del navegador. |
| Computador | Chrome, Edge, Firefox, Safari de los últimos 2–3 años | |
| Tablet | Igual que teléfono | |

El código se compila para ese mínimo (`build.target` en `vite.config.js`).

## Funciones y límites por sistema
| Función | Android / computador | iPhone / iPad |
|---|---|---|
| Registro, compra, pedidos, chat, mapas | Sí | Sí |
| Cámara para la foto del domiciliario | Sí | Sí (si se niega el permiso, hay un botón alterno «Tomar con la cámara del celular») |
| Ubicación (GPS) | Sí | Sí, con permiso; solo mientras la app está abierta |
| Avisos con la pantalla apagada (push) | Sí | **Solo iOS 16.4+ y con AmiOriente agregada a la pantalla de inicio**; si no se cumple, la app lo explica en vez de mostrar un botón que no funciona |
| Notificación del navegador (negocio) | Sí | No disponible en Safari normal: el aviso en pantalla y el sonido siguen funcionando |
| Instalar la app | Botón «Instalar» | Instrucciones «Compartir → Agregar a pantalla de inicio» |
| Ubicación del domiciliario en segundo plano | Limitada por el sistema | Limitada por el sistema (la app debe estar abierta) |

## Protecciones para dispositivos con restricciones
- **Almacenamiento bloqueado** (iPhone con «Bloquear todas las cookies», modo Aislamiento, navegadores dentro de otras apps): la app arranca igual y guarda en memoria durante la sesión (`src/lib/almacenamiento.js`).
- **Pantalla en blanco al arrancar:** un respaldo global muestra el mensaje con «Reintentar» (`src/main.jsx`).
- **Navegador muy antiguo:** mensaje «Actualiza tu navegador» (`public/navegador-antiguo.js`).
- **Safari:** altura de pantalla real (`dvh`), sin acercamiento automático al tocar un campo (letra de 16 px) y barra de estado que no tapa el contenido.

## Cómo probar en un iPhone
1. Abrir `https://ami-oriente-app.vercel.app` en Safari; registrarse e iniciar sesión con cada perfil.
2. Domiciliario: registro con foto (permitir cámara) y declaración firmada.
3. Compra completa y seguimiento en el mapa.
4. Agregar a la pantalla de inicio y abrir desde ese ícono; activar avisos (iOS 16.4+).
5. Si algo falla, anotar el modelo, la versión de iOS y el mensaje; el panel de administración → «Errores de la app» muestra el sistema y el navegador de cada error.

## Áreas seguras del iPhone (diciembre 2026)
Con `viewport-fit=cover` la app ocupa toda la pantalla, también bajo la hora/batería y el indicador de inicio. Por eso:
- La cabecera (`SiteHeader`) suma `env(safe-area-inset-top)` y la barra inferior (`BottomNavBar`) suma `env(safe-area-inset-bottom)`; el contenido deja ese espacio extra.
- El color de la barra de estado (`theme-color`) cambia con el tema (blanco/oscuro) para no mostrar una franja de otro color (`ThemeContext.aplicarColorBarraEstado`).
- Qué probar en el iPhone: Safari y la app instalada en pantalla de inicio, modo claro y oscuro: la hora no queda sobre la cabecera, la barra inferior no toca el indicador de inicio y no hay franja verde arriba.
