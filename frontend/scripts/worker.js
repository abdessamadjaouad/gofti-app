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
  const entry = url.pathname + 'index.html'
  if (event.request.mode === 'navigate' && shell.includes(entry)) {
    // Both localized shells and legacy redirects must work offline.
    event.respondWith(caches.match(entry, { cacheName }).then(response => response ?? fetch(event.request)))
  } else if (shell.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName }).then(response => response ?? fetch(event.request)))
  } else if (url.pathname.startsWith('/images/') && event.request.destination === 'image') {
    event.respondWith(photoResponse(event.request, url.pathname))
  }
})
