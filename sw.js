// Speichert die App auf dem Gerät, damit sie ohne Internet startet.
// Neue Dateien werden im Hintergrund geladen und erscheinen beim nächsten Start.
const SPEICHER = 'us-grid-7';
const DATEIEN = ['./', 'index.html', 'style.css', 'app.js', 'inhalte.js', 'kartendaten.js', 'manifest.webmanifest',
  'overpass-600.woff2', 'overpass-900.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(SPEICHER).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('us-grid-') && n !== SPEICHER).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(SPEICHER).then(async c => {
    const da = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : undefined);
    const netz = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (da) { e.waitUntil(netz.catch(() => {})); return da; }
    return netz;
  }));
});
