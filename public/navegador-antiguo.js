// Se ejecuta SOLO en navegadores que no entienden módulos de JavaScript (los modernos lo ignoran).
(function () {
  var raiz = document.getElementById('root');
  if (!raiz) return;
  raiz.innerHTML =
    '<div style="font-family:Arial,sans-serif;max-width:420px;margin:15vh auto;padding:24px;text-align:center">' +
    '<h1 style="font-size:20px;margin:0 0 12px">Actualiza tu navegador</h1>' +
    '<p style="font-size:15px;line-height:1.5;color:#374151">AmiOriente necesita una versión más reciente de tu navegador. ' +
    'En iPhone o iPad actualiza iOS a la versión 14 o superior; en Android, actualiza Chrome desde Google Play.</p>' +
    '</div>';
})();
