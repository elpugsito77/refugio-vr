// Guarda Refugio en los lentes la primera vez que lo abres. Las siguientes veces abre al instante
// desde la copia guardada, aunque el internet falle o el servidor (Netlify / jsDelivr) no responda.
// En segundo plano descarga la versión nueva, así que tus cambios siguen llegando.
const CACHE = 'refugio-v12';
const CDN = 'https://cdn.jsdelivr.net/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const propio = url.origin === self.location.origin;
  if (!propio && !req.url.startsWith(CDN)) return;   // Spotify y lo demás: directo a internet

  // La página principal: primero internet (para tener lo más nuevo), si falla la copia guardada.
  if (req.mode === 'navigate') {
    ev.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const r = await fetch(req);
        if (r.ok) cache.put(url.origin + url.pathname, r.clone());
        return r;
      } catch {
        return (await cache.match(url.origin + url.pathname)) || (await cache.match(url.origin + '/')) || Response.error();
      }
    })());
    return;
  }

  // Código, librería 3D y sonidos: la copia guardada al instante y se actualiza por detrás.
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(req);
    const nueva = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (guardada) { ev.waitUntil(nueva); return guardada; }
    return (await nueva) || Response.error();
  })());
});
