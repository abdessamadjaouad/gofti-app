// Cache the full shell before activating. Keep the previous worker in charge
// of any open tabs until they're closed so they can keep using their build.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('gofti-shell-') && key !== cacheName).map(key => caches.delete(key)),
  )).then(() => self.clients.claim()))
})

// Save photos only when a shopper views them. Requests for prices stay on the
// network, since cached prices could look current after a publication changes.
async function photoResponse(request, path) {
  const cache = await caches.open(cacheName)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put(path, response.clone()).catch(() => {})
    return response
  } catch {
    return await cache.match(path) ?? Response.error()
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/app/')) {
    // The app shell opens offline. Cache the landing entry too so an old
    // bookmark like /#panier can still redirect into the installed app.
    event.respondWith(caches.match(url.pathname + 'index.html', { cacheName }).then(response => response ?? fetch(event.request)))
  } else if (shell.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName }).then(response => response ?? fetch(event.request)))
  } else if (url.pathname.startsWith('/images/') && event.request.destination === 'image') {
    event.respondWith(photoResponse(event.request, url.pathname))
  }
})
