// Guarda a "casca" do app para abrir mesmo com internet ruim. Sempre tenta a versão nova primeiro.
const C = 'hunter-6', CASCA = ['/', '/estilo.css', '/app.js', '/baloo.woff2', '/icone-192.png', '/logo.webp', '/turma.webp', '/app.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(CASCA)).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !(CASCA.includes(u.pathname) || u.pathname === '/catalogo.json' || u.pathname.startsWith('/jogo-'))) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(u.pathname, k)); } return r; }).catch(() => caches.match(u.pathname)));
});
