const C = 'lettore-f7b0349901';
const F = ['./', 'app.webmanifest', 'icona-180.png', 'icona-192.png', 'icona-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lettore-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
async function ricevi(req) {
  try {
    const c = await caches.open('ricevuti'); let n = 0;
    for (const f of (await req.formData()).getAll('file')) if (f instanceof File) await c.put('./ricevuto-' + Date.now() + '-' + n++, new Response(f, { headers: { 'x-nome': encodeURIComponent(f.name || 'Senza nome') } }));
  } catch {}
  return Response.redirect('./', 303);
}
self.addEventListener('fetch', e => { if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/ricevi')) return e.respondWith(ricevi(e.request)); if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(C).then(async c => (e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request)) || fetch(e.request))); });
