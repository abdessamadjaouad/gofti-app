import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'

// Vite names scripts and styles with a build hash. Collect the actual output
// paths here so the offline app always loads files from the same build.
const dist = new URL('../dist/', import.meta.url)
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
const assets = (await readdir(new URL('assets/', dist))).sort().map(name => 'assets/' + name)
const shell = [
  'index.html', 'app/index.html', 'locale-redirect.js', 'fr/app/index.html', 'ar/app/index.html',
  'gofti-logo.svg', 'gofti-logo-dark.svg', 'gofti-logo-gofa.svg', 'icons.svg',
  'gofti-logo-ar.svg', 'gofti-logo-ar-dark.svg',
  'manifest.webmanifest', 'fr/app/manifest.webmanifest', 'ar/app/manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'fonts/inter-latin.woff2', 'fonts/noto-sans-arabic.woff2', ...assets,
]
const revision = createHash('sha256').update(worker)
for (const path of shell) revision.update(await readFile(new URL(path, dist)))
const cacheName = 'gofti-shell-' + revision.digest('hex').slice(0, 16)
await writeFile(new URL('sw.js', dist),
  'const cacheName = ' + JSON.stringify(cacheName) + '\n' +
  'const shell = ' + JSON.stringify(shell.map(path => '/' + path)) + '\n' +
  worker,
)
