# Fuente del manual (v5, diciembre 2026)

- `manual-v5.html`: el manual completo, autocontenido (estilos y diagramas incluidos). Las
  imágenes están en `img/`.
- Para generar el PDF: abrir el HTML con Chromium e imprimir a PDF respetando el tamaño de
  página del CSS (en Playwright: `page.pdf({ preferCSSPageSize: true, printBackground: true })`).
  El resultado va en `../AmiOriente_Manual_de_Usuario.pdf`.
- Los números de página del índice son fijos en el HTML: si cambia el contenido, revísalos.
- `novedades-noviembre-2026.html`: fuente de las páginas de novedades de la v2 (reemplazada por la v4).
- Las capturas se generan con `tools/manual-capturas/` (datos de demostración).

## Logo (diciembre 2026)
La portada de cada manual incrusta el logo de la app (`public/logo.svg`) en lugar de la letra «A» provisional.
Las capturas con encabezado del sitio (`home`, `directorio`, `productos`, `turismo`, `precios`, `confirmacion`, `admin`)
se regeneraron con el logo nuevo y la interfaz vigente (la de tarifas ahora muestra «Todo es por comisión · 12 %»).

## Capturas con las fotos de categoría (diciembre 2026)
`home`, `directorio`, `productos` y `turismo` se regeneraron con la interfaz vigente: baldosas de categoría con foto en Inicio y portadas con la ilustración por defecto para negocios y productos sin imagen propia. El capítulo del negocio menciona la imagen opcional del registro. Se regeneraron los 5 PDF (completo v5 y los 4 por perfil v3); las páginas siguen en 41/16/15/14/19.

## Captura de Turismo (diciembre 2026)
`img/turismo.jpg` se regeneró con los lugares reales de Marinilla y el Oriente (datos de demostración sin fotos externas: se ven las ilustraciones de respaldo). Hoy ningún manual la incluye; queda lista para cuando se agregue una pantalla de Turismo. `tools/manual-capturas/capturas.cjs` (`p-turismo`) trae la lista de lugares y categorías de demostración.
