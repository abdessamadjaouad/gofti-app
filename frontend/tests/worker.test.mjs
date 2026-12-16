import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../scripts/worker.js', import.meta.url), 'utf8')
const fallbackPages = { fr: '/offline/fr.html', ar: '/offline/ar.html' }
const fallbackAssets = [fallbackPages.fr, fallbackPages.ar, '/gofti-logo.svg', '/gofti-logo-ar.svg']
const cacheName = 'gofti-offline-test'

// Run the real worker script against small browser API fakes. This exercises the
// lifecycle events and fetch decisions without depending on a Vite build.
function createWorker(fetchImpl = async () => { throw new TypeError('offline') }) {
  const stores = new Map()
  const added = []
  const deleted = []
  const listeners = new Map()
  let skipped = false
  let claimed = false

  function open(name) {
    if (!stores.has(name)) stores.set(name, new Map())
    const entries = stores.get(name)
    return Promise.resolve({
      async addAll(paths) {
        for (const path of paths) {
          added.push(path)
          entries.set(path, 'cached ' + path)
        }
      },
      async match(path) {
        const body = entries.get(path)
        return body && new Response(body)
      },
    })
  }

  const caches = {
    open,
    async keys() { return [...stores.keys()] },
    async delete(name) { deleted.push(name); return stores.delete(name) },
  }
  const self = {
    location: { origin: 'https://gofti.test' },
    addEventListener(type, callback) { listeners.set(type, [...listeners.get(type) ?? [], callback]) },
    async skipWaiting() { skipped = true },
    clients: { async claim() { claimed = true } },
  }

  const start = new Function('self', 'caches', 'fetch', 'Response', 'URL', `
    const cacheName = ${JSON.stringify(cacheName)}
    const fallbackPages = ${JSON.stringify(fallbackPages)}
    const fallbackAssets = ${JSON.stringify(fallbackAssets)}
    ${source}
  `)
  start(self, caches, fetchImpl, Response, URL)

  async function dispatchLifecycle(type) {
    let work
    for (const listener of listeners.get(type) ?? []) {
      listener({ waitUntil(promise) { work = promise } })
    }
    await work
  }

  async function dispatchFetch(request) {
    let response
    let intercepted = false
    for (const listener of listeners.get('fetch') ?? []) {
      listener({
        request,
        respondWith(promise) { intercepted = true; response = promise },
      })
    }
    return { intercepted, response: response && await response }
  }

  return {
    added, deleted, open, stores,
    skipped: () => skipped,
    claimed: () => claimed,
    install: () => dispatchLifecycle('install'),
    activate: () => dispatchLifecycle('activate'),
    fetch: dispatchFetch,
    seed(name) { stores.set(name, new Map()) },
    entries(name) { return [...stores.get(name).keys()] },
  }
}

function request(url, options = {}) {
  return { url, mode: 'navigate', destination: '', method: 'GET', ...options }
}

describe('offline service worker', () => {
  it('installs only the connection pages and their logos, then takes over', async () => {
    const worker = createWorker()
    await worker.install()

    expect(worker.added).toEqual(fallbackAssets)
    expect(worker.entries(cacheName).sort()).toEqual([...fallbackAssets].sort())
    for (const appAsset of ['/fr/app/', '/ar/app/', '/assets/index.js', '/fonts/inter-latin.woff2', '/manifest.webmanifest']) {
      expect(worker.added).not.toContain(appAsset)
    }
    expect(worker.skipped()).toBe(true)
  })

  it('retires legacy Gofti caches while keeping current and unrelated caches', async () => {
    const worker = createWorker()
    await worker.install()
    worker.seed('gofti-shell-old')
    worker.seed('gofti-offline-previous')
    worker.seed('unrelated-cache')
    worker.seed('gofti-unrelated-cache')
    await worker.activate()

    expect(worker.deleted.sort()).toEqual(['gofti-offline-previous', 'gofti-shell-old'])
    expect(worker.entries(cacheName).sort()).toEqual([...fallbackAssets].sort())
    expect(worker.stores.has('unrelated-cache')).toBe(true)
    expect(worker.stores.has('gofti-unrelated-cache')).toBe(true)
    expect(worker.claimed()).toBe(true)
  })

  it('answers a failed app navigation with the matching localized fallback', async () => {
    const worker = createWorker()
    await worker.install()

    for (const [url, cached] of [
      ['https://gofti.test/fr/app/', '/offline/fr.html'],
      ['https://gofti.test/ar/app/?from=home', '/offline/ar.html'],
      ['https://gofti.test/app/', '/offline/fr.html'],
      ['https://gofti.test/fr/app', '/offline/fr.html'],
      ['https://gofti.test/ar/app/index.html', '/offline/ar.html'],
    ]) {
      const { intercepted, response } = await worker.fetch(request(url))
      expect(intercepted, url).toBe(true)
      expect(await response.text(), url).toBe('cached ' + cached)
    }
  })

  it('serves the cached fallback logo when the network fails', async () => {
    const worker = createWorker()
    await worker.install()
    const { intercepted, response } = await worker.fetch(
      request('https://gofti.test/gofti-logo-ar.svg', { mode: 'no-cors', destination: 'image' }),
    )
    expect(intercepted).toBe(true)
    expect(await response.text()).toBe('cached /gofti-logo-ar.svg')
  })

  it('uses the network for app navigation without caching the response', async () => {
    let calls = 0
    const worker = createWorker(async (_request, options) => {
      expect(options).toEqual({ cache: 'no-store' })
      calls += 1
      return new Response('<div id="app"></div>', { status: 200 })
    })
    await worker.install()
    const { intercepted, response } = await worker.fetch(request('https://gofti.test/fr/app/'))
    expect(intercepted).toBe(true)
    expect(calls).toBe(1)
    expect(await response.text()).toBe('<div id="app"></div>')
    expect(worker.added).toEqual(fallbackAssets)
    expect(worker.entries(cacheName).sort()).toEqual([...fallbackAssets].sort())
  })

  it('leaves other pages, APIs, static assets and cross-origin requests alone', async () => {
    const worker = createWorker()
    await worker.install()

    for (const item of [
      request('https://gofti.test/'),
      request('https://gofti.test/fr/'),
      request('https://gofti.test/ar/donnees/'),
      request('https://gofti.test/fr/app/details'),
      request('https://gofti.test/api/v1/cities', { mode: 'cors' }),
      request('https://gofti.test/assets/index.js', { mode: 'cors', destination: 'script' }),
      request('https://gofti.test/fonts/inter-latin.woff2', { mode: 'cors', destination: 'font' }),
      request('https://gofti.test/images/carottes-demo.webp', { mode: 'no-cors', destination: 'image' }),
      request('https://other.test/fr/app/'),
      request('https://gofti.test/fr/app/', { method: 'POST' }),
    ]) {
      const { intercepted } = await worker.fetch(item)
      expect(intercepted, item.url).toBe(false)
    }
    expect(worker.added).toEqual(fallbackAssets)
  })

  it('ships localized, script-free connection pages with Retry links', async () => {
    const fr = await readFile(new URL('../public/offline/fr.html', import.meta.url), 'utf8')
    const ar = await readFile(new URL('../public/offline/ar.html', import.meta.url), 'utf8')
    expect(fr).toContain('lang="fr-MA" dir="ltr"')
    expect(fr).toContain('href="/fr/app/"')
    expect(fr).toContain('Réessayer')
    expect(fr).toContain('/gofti-logo.svg')
    expect(ar).toContain('lang="ar-MA" dir="rtl"')
    expect(ar).toContain('href="/ar/app/"')
    expect(ar).toContain('إعادة المحاولة')
    expect(ar).toContain('/gofti-logo-ar.svg')
    for (const page of [fr, ar]) {
      expect(page).not.toMatch(/<script|localStorage|\/api\//)
    }
  })
})
