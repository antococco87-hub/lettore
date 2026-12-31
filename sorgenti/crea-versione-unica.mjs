// Unisce pagina, programma e librerie in un solo file che funziona senza connessione.
import fs from 'node:fs';
const d = new URL('.', import.meta.url), r = f => fs.readFileSync(new URL(f, d), 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
let h = r('index.html').replace(/<link rel="stylesheet"[^>]*>\n/, '');
const libs = ['purify', 'marked', 'jszip', 'pdf', 'pdf-lib', 'mammoth', 'fonts'].map(f => `<script>${safe(r(`lib/${f}.js`))}</script>`).join('\n');
const i = h.indexOf('<script src="lib/purify.js">');
h = h.slice(0, i) + libs + `\n<script type="text/plain" id="worker-src">${safe(r('lib/pdf.worker.js'))}</script>\n<script>${safe(r('app.js'))}</script>\n</body></html>\n`;
fs.writeFileSync(new URL('Il mio lettore.html', d), h);

// Versione installabile sul telefono: va messa su un indirizzo https, poi funziona senza connessione.
import { createHash } from 'node:crypto';
const out = f => new URL('telefono/' + f, d);
const p = h.replace('</title>', '</title>\n<link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icona-180.png"><meta name="theme-color" content="#6d1526"><meta name="apple-mobile-web-app-title" content="Lettore">')
  .replace(/<\/body><\/html>\s*$/, "<script>navigator.serviceWorker?.register('sw.js')</script>\n</body></html>\n");
fs.writeFileSync(out('index.html'), p);
const TIPI = { 'application/pdf': ['.pdf'], 'application/epub+zip': ['.epub'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'text/plain': ['.txt'], 'text/markdown': ['.md'], 'application/vnd.comicbook+zip': ['.cbz'] };
fs.writeFileSync(out('app.webmanifest'), JSON.stringify({ name: 'Il mio lettore', short_name: 'Lettore', lang: 'it', start_url: './', scope: './', display: 'standalone', background_color: '#6d1526', theme_color: '#6d1526',
  launch_handler: { client_mode: 'navigate-existing' },
  file_handlers: [{ action: './', accept: TIPI }],
  share_target: { action: './ricevi', method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'file', accept: [...Object.keys(TIPI), ...Object.values(TIPI).flat(), 'image/*'] }] } },
  icons: [192, 512].map(n => ({ src: `icona-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' })) }, null, 1));
fs.writeFileSync(out('sw.js'), `const C = 'lettore-${createHash('sha256').update(p).digest('hex').slice(0, 10)}';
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
`);

// Pagina dentro l'applicazione Android: la stessa, più il collegamento con il telefono.
if (fs.existsSync(new URL('android/ponte.js', d))) {
  fs.mkdirSync(new URL('android/assets/', d), { recursive: true });
  const k = h.lastIndexOf('<script>');
  fs.writeFileSync(new URL('android/assets/index.html', d), h.slice(0, k) + `<script>${safe(r('android/ponte.js'))}</script>\n` + h.slice(k));
}
