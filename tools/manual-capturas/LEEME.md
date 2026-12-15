# Capturas del manual de usuario

Generan las pantallas de `docs/manual-usuario/fuente/img/` con **datos de demostración**
(un restaurante, un cliente y un domiciliario inventados). Sirven para refrescar el manual
cuando cambie la interfaz. No contactan ningún servidor real: Supabase se simula con
`page.route` y los mapas usan una imagen local.

```bash
# 1) Compilar la app con variables de prueba (no son credenciales reales)
VITE_SUPABASE_URL=https://prueba.supabase.co VITE_SUPABASE_ANON_KEY=prueba \
  npx vite build --outDir dist-e2e

# 2) Capturar (requiere Playwright y Chromium)
mkdir -p /tmp/capturas
node tools/manual-capturas/capturas.cjs /tmp/capturas          # todas
node tools/manual-capturas/capturas.cjs /tmp/capturas t-       # solo las del negocio (prefijo)
```

- `harness.cjs`: servidor estático de `dist-e2e` y utilidades de sesión simulada.
- `scenes.cjs`: datos de demostración y respuestas simuladas de la base de datos.
- `capturas.cjs`: lista de pantallas (`c-` cliente, `t-` negocio, `d-` domiciliario, `a-` administración, `p-` páginas públicas con el encabezado y el logo: inicio, directorio, productos, turismo y tarifas).

Después, optimizar a JPEG (≈1400 px de ancho en escritorio, ≈640 px en celular) y copiar a
`docs/manual-usuario/fuente/img/`. El manual (`fuente/manual-v3.html`) se convierte a PDF con
Chromium (`page.pdf({ preferCSSPageSize: true, printBackground: true })`).
