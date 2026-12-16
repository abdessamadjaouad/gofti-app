// The service worker only stores the offline connection pages and their logos.
// App shells, scripts, fonts, photos and API responses stay on the network so an
// offline launch cannot show stale prices or shopping UI. Build-worker prepends
// cacheName, fallbackPages and fallbackAssets from the production build.

// Pick the connection page for an app entry only. The legacy /app/ shortcut
// defaults to French because the URL selects the language in V1.
function fallbackPageFor(pathname) {
  if (['/fr/app/', '/fr/app', '/fr/app/index.html'].includes(pathname)) return fallbackPages.fr
  if (['/ar/app/', '/ar/app', '/ar/app/index.html'].includes(pathname)) return fallbackPages.ar
  if (['/app/', '/app', '/app/index.html'].includes(pathname)) return fallbackPages.fr
  return null
}

// Require the network for app documents so a fresh HTTP cache entry cannot
// reopen the app offline. The fallback logos still use normal HTTP caching.
async function networkOrFallback(request, fallbackPath) {
  try {
    return await fetch(request, request.mode === 'navigate' ? { cache: 'no-store' } : undefined)
  } catch {
    const cache = await caches.open(cacheName)
    return await cache.match(fallbackPath) ?? Response.error()
  }
}

self.addEventListener('install', event => {
  // Cache the minimal fallback, then take over promptly so legacy shell caches
  // can be retired even while an older tab is still open.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(fallbackAssets)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  // Delete older Gofti caches (legacy gofti-shell-* and previous fallback
  // versions) but leave caches owned by other apps on this origin untouched.
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => key !== cacheName && (key.startsWith('gofti-shell-') || key.startsWith('gofti-offline-')))
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

const fallbackImages = fallbackAssets.filter(path => path !== fallbackPages.fr && path !== fallbackPages.ar)

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    const fallbackPage = fallbackPageFor(url.pathname)
    if (fallbackPage) event.respondWith(networkOrFallback(request, fallbackPage))
  } else if (request.destination === 'image' && fallbackImages.includes(url.pathname)) {
    // The connection page needs its logo offline. Other photos stay out of the
    // worker cache and use ordinary HTTP caching instead.
    event.respondWith(networkOrFallback(request, url.pathname))
  }
})
