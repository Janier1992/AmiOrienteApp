/* Avisos push de AmiOriente (se carga dentro del service worker principal con importScripts). */
self.addEventListener('push', (event) => {
  let datos = {};
  try { datos = event.data ? event.data.json() : {}; } catch (e) { datos = { body: event.data && event.data.text() }; }
  const titulo = datos.title || 'AmiOriente';
  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: datos.body || '',
      icon: '/logo.png',
      badge: '/logo.png',
      tag: datos.tag || undefined,
      renotify: Boolean(datos.tag),
      vibrate: [200, 100, 200, 100, 400],
      requireInteraction: true,
      data: { url: datos.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destino = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      for (const ventana of ventanas) {
        if (ventana.url.startsWith(self.location.origin) && 'focus' in ventana) {
          if ('navigate' in ventana) ventana.navigate(destino);
          return ventana.focus();
        }
      }
      return self.clients.openWindow(destino);
    }),
  );
});
