# Google Maps en AmiOriente

Estado: **seguimiento del pedido del cliente** (negocio, cliente y domiciliario en vivo, línea de estado, ruta por calles y tiempo con
tráfico). Las demás pantallas con mapa (domiciliario, selector de ubicación, Turismo) siguen con MapTiler/OSM hasta sus propios lotes.

## Cómo se activa (y cómo se apaga)
- Se activa **solo** con `VITE_MAP_PROVIDER=google` **y** `VITE_GOOGLE_MAPS_KEY` en Vercel (más `VITE_GOOGLE_MAP_ID`). Después, volver a desplegar.
- Sin esas variables todo sigue como antes. Si Google falla al cargar (llave inválida, sitio no permitido, sin red), la pantalla vuelve sola
  al mapa anterior.
- Para apagarlo: quitar `VITE_MAP_PROVIDER=google` (o la llave) y volver a desplegar.

## Puesta en marcha (una vez; la hace quien administra la cuenta de Google)
1. **Google Cloud:** crear un proyecto y activar la **facturación** (tarjeta). No hay membresía: se paga por uso, con un cupo gratis mensual por tipo de llamada (ver la [hoja de precios oficial](https://developers.google.com/maps/billing-and-pricing/pricing)).
2. **Activar APIs:** Maps JavaScript API y Routes API (para la ruta y el tiempo con tráfico). Para lotes posteriores: Places API (New) y Geocoding API.
3. **Map ID:** en Google Maps Platform → Administración de mapas, crear un *Map ID* de tipo JavaScript (vectorial). Va en `VITE_GOOGLE_MAP_ID`.
4. **Llave de API:** crear una llave y **restringirla**: por *sitio web* (`https://ami-oriente-app.vercel.app/*` y el dominio propio) y por *API* (solo las activadas arriba). La llave se ve en el navegador: la restricción es lo que la protege.
5. **Presupuesto y cuotas:** crear una **alerta de presupuesto** (por ejemplo 50 %, 90 % y 100 %) y fijar una **cuota diaria** por API para que un error no genere una factura grande.
6. **Vercel:** guardar la llave y el Map ID como variables de entorno (nunca en el chat ni en el repositorio) y volver a desplegar.

## Qué consume y cómo se limita el costo
- Cada vez que el cliente abre un pedido «En curso» con el mapa, se cuenta una carga del mapa.
- La ruta por calles (Routes) se recalcula solo si cambió el destino, o pasaron 30 s **y** el domiciliario se movió 100 m o más (`src/lib/maps/recalculoDeRuta.js`).
- Sin ruta (falla, cuota agotada), la pantalla muestra una línea recta punteada y el tiempo aproximado.

## Seguridad
- La política de contenido (`vercel.json`) permite scripts solo de `maps.googleapis.com` y `maps.gstatic.com`, y conexiones a las APIs de Google
  necesarias. **No** se agregó `unsafe-eval`. Si en una publicación real el mapa no dibuja y la consola muestra un bloqueo de la política,
  se revisa qué directiva falta antes de ampliarla.
- Google pasa a ser **subencargado** de datos (recibe coordenadas y la IP): debe figurar en el Anexo E del contrato y en la Política de Privacidad.

## Verificación que falta (no se puede hacer desde el entorno de desarrollo)
Ensayo con una publicación de Vercel y la llave real: ver el mapa de Google, mover al domiciliario, confirmar ruta y tiempo, probar que con
la llave quitada vuelve el mapa anterior y revisar el consumo en el panel de Google Cloud tras el ensayo.
