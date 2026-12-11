// Vuelta desde Wompi. Wompi agrega «id» (la transacción) a la dirección de retorno; la aplicación usa
// rutas con «#», así que esta página recoge los datos y entra a la pantalla de resultado.
(function () {
  var datos = location.search + location.hash;
  var pedido = (datos.match(/order_id=([0-9a-fA-F-]{36})/) || [])[1] || '';
  var transaccion = (datos.match(/[?&]id=([A-Za-z0-9_-]{4,80})/) || [])[1] || '';
  var base = location.pathname.replace(/pago-resultado\.html$/, '');
  var ruta = '#/pago-resultado?order_id=' + encodeURIComponent(pedido) + (transaccion ? '&id=' + encodeURIComponent(transaccion) : '');
  location.replace(base + ruta);
})();
