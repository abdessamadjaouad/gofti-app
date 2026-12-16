import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

// Version the offline connection screen cache from its content. Only the
// fallback pages and their brand logos are stored; Vite assets, fonts and the
// app shell stay on the network and use ordinary HTTP caching.
const dist = new URL('../dist/', import.meta.url)
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const fallbackPages = { fr: '/offline/fr.html', ar: '/offline/ar.html' }
const fallbackAssets = [fallbackPages.fr, fallbackPages.ar, '/gofti-logo.svg', '/gofti-logo-ar.svg']
const revision = createHash('sha256').update(worker)
for (const path of fallbackAssets) {
  revision.update(path)
  revision.update(await readFile(new URL(path.slice(1), dist)))
}
const cacheName = 'gofti-offline-' + revision.digest('hex').slice(0, 16)
await writeFile(new URL('sw.js', dist),
  'const cacheName = ' + JSON.stringify(cacheName) + '\n' +
  'const fallbackPages = ' + JSON.stringify(fallbackPages) + '\n' +
  'const fallbackAssets = ' + JSON.stringify(fallbackAssets) + '\n' +
  worker,
)
