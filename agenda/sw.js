// Agenda web · network-first: con internet siempre la versión publicada; sin internet, la última guardada.
const CACHE='tania-agenda-v24';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./index.html','./app.css','./app.js','./native-web.js','./legado.js','./agenda-web.js','./catalogo.js','./mensajes-aprobacion.js','./web.js','./sync.js','./avisos.js','./calimp.js','./logo.png','./servicios-vivo.js','./panel.js','./extraccion.js','./perfeccionamiento.js','./recuperacion.js','./solicitudes.js','../js/catalogo-vivo.js','../admin/flyers.js','../admin/flyers-disenos.js','../admin/flyers.css']).catch(()=>{})))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tania-agenda-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{if(res.ok&&res.type==='basic'){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r.mode==='navigate'?'./index.html':r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./index.html'):Response.error()))))});
