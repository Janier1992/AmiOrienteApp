# Fuente del manual (v3, diciembre 2026)

- `manual-v3.html`: el manual completo, autocontenido (estilos y diagramas incluidos). Las
  imágenes están en `img/`.
- Para generar el PDF: abrir el HTML con Chromium e imprimir a PDF respetando el tamaño de
  página del CSS (en Playwright: `page.pdf({ preferCSSPageSize: true, printBackground: true })`).
  El resultado va en `../AmiOriente_Manual_de_Usuario.pdf`.
- Los números de página del índice son fijos en el HTML: si cambia el contenido, revísalos.
- `novedades-noviembre-2026.html`: fuente de las páginas de novedades de la v2 (reemplazada por la v3).
- Las capturas se generan con `tools/manual-capturas/` (datos de demostración).
