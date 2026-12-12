/* مساري — يعمل دون إنترنت. الشبكة أولًا لتصلك التحديثات، ثم النسخة المخزنة.
   لا يلمس هذا الملف بياناتك: هي في IndexedDB، وهنا ملفات التطبيق فقط. */
const CACHE = 'masari-app';
const ASSETS = ['./', 'index.html', 'styles.css', 'core.js', 'content.js', 'reports.js', 'page-today.js', 'page-learn.js', 'page-work.js',
  'page-advisor.js', 'page-records.js', 'page-settings.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'guide.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(e.request, { cache: 'no-cache' }).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; });
    const wait = new Promise((_, rej) => setTimeout(rej, 3500));
    try { return await Promise.race([net, wait]); }
    catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await cache.match('index.html'));
      return hit || net;
    }
  })());
});
