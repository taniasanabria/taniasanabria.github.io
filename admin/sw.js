// versión 2026-12-10 (sin avisos: las reservas se avisan solo en la agenda)
/*
 * Service worker del Panel de Tania (alcance: /admin/).
 * Desde 2026-12-10 el panel NO muestra notificaciones de reservas: llegan solo a la agenda.
 * Este service worker se da de baja de los avisos push que hubieran quedado de antes y no guarda nada en caché.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();   // el servidor limpia la fila sola cuando el aviso rebota (expirada)
  } catch { /* sin push */ }
  await self.clients.claim();
})()));

// Un aviso que llegue igual (suscripción vieja todavía no dada de baja) se descarta: no se muestra nada.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    try { const sub = await self.registration.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch { /* nada */ }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = (e.notification.data && e.notification.data.url) || new URL('./', self.registration.scope).href;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = abiertas.find((c) => c.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); return; }
    await self.clients.openWindow(destino);
  })());
});
