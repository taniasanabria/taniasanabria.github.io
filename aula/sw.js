// Service worker del Aula: la app abre aunque la señal sea mala (los datos siempre se piden en línea).
const CACHE = 'aula-tania-v22';
const BASE = ['./', 'index.html', 'aula.css', 'aula.js', 'pedido-fecha.js', 'camara.js', 'manifest.webmanifest', '../admin/vendor/supabase.js',
  '../js/config.js', '../img/logo-96.webp', '../img/logo-192.webp', '../img/retrato-540.webp', '../img/marmol-800.webp',
  '../fonts/cinzel-latin.woff2', '../fonts/montserrat-latin.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Supabase: siempre en línea
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// 2026-11-29 · Recordatorio de cuotas (push de la Edge Function "recordar-cuotas")
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Recordatorio de cuota', {
    body: d.cuerpo || 'Tocá para ver tus cuotas.', tag: d.tag || 'cuotas', renotify: true,
    icon: '../img/logo-192.webp', badge: '../img/logo-96.webp', data: { url: d.url || new URL('./#/cuotas', self.registration.scope).href } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = (e.notification.data && e.notification.data.url) || new URL('./#/cuotas', self.registration.scope).href;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const aula = abiertas.find((c) => c.url.startsWith(self.registration.scope));
    if (aula) { try { if ('navigate' in aula) await aula.navigate(destino); await aula.focus(); return; } catch { /* abre una nueva */ } }
    await self.clients.openWindow(destino);
  })());
});
