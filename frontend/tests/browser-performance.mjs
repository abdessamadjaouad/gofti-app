import { chromium } from 'playwright'

const origin = new URL(process.env.GOFTI_PREVIEW_URL || 'http://127.0.0.1:4173').origin
const budget = { transfer: 150_000, script: 30_000, css: 15_000 }

// Reuse the same profile in each cold context so before and after numbers are
// comparable. Disable the worker to isolate the app's own requests.
async function throttle(context, page) {
  const devtools = await context.newCDPSession(page)
  await devtools.send('Network.enable')
  await devtools.send('Network.setCacheDisabled', { cacheDisabled: true })
  await devtools.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750,
  })
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 })
}

// Install the observers before navigation. Largest layout-shift session and
// sampled interaction duration are lab signals, useful alongside device checks.
function observePerformance() {
  const metrics = { lcpMs: null, cls: 0, interactionMs: 0 }
  window.goftiPerformance = metrics
  let windowStart = 0
  let lastShift = 0
  let windowScore = 0
  new PerformanceObserver(list => {
    metrics.lcpMs = list.getEntries().at(-1).startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue
      if (windowScore === 0 || entry.startTime - lastShift > 1000 || entry.startTime - windowStart > 5000) {
        windowStart = entry.startTime
        windowScore = 0
      }
      lastShift = entry.startTime
      windowScore += entry.value
      metrics.cls = Math.max(metrics.cls, windowScore)
    }
  }).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.interactionId) metrics.interactionMs = Math.max(metrics.interactionMs, entry.duration)
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 })
}

// Resource Timing separates compressed payload from the bytes on the wire.
function initialSizes() {
  const totals = { transfer: 0, script: 0, css: 0, fonts: 0, photos: 0 }
  const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
  for (const entry of resources) {
    const url = new URL(entry.name)
    if (url.origin !== location.origin) continue
    totals.transfer += entry.transferSize
    if (url.pathname.endsWith('.js')) totals.script += entry.encodedBodySize
    if (url.pathname.endsWith('.css')) totals.css += entry.encodedBodySize
    if (url.pathname.startsWith('/fonts/')) totals.fonts += entry.transferSize
    if (url.pathname.startsWith('/images/')) totals.photos += entry.transferSize
  }
  return totals
}

// Load one localized app, then search and add a familiar item in the demo.
// Capture startup bytes before those interactions start new requests.
async function measure(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  })
  try {
    const page = await context.newPage()
    await page.addInitScript(observePerformance)
    await throttle(context, page)
    await page.goto(origin + '/' + locale + '/app/', { waitUntil: 'networkidle' })
    await page.locator('.products .product').first().waitFor()
    const sizes = await page.evaluate(initialSizes)
    const lcpMs = await page.evaluate(() => window.goftiPerformance.lcpMs)
    await page.getByRole('searchbox').fill(locale === 'ar' ? 'موسكا' : 'Muscates')
    await page.getByRole('button', { name: locale === 'ar' ? 'أضف الجزر — موسكا' : 'Ajouter Carottes — Muscates' }).click()
    await page.getByRole('link', { name: locale === 'ar' ? 'عرض سلتي' : 'Voir mon panier', exact: true }).click()
    await page.locator('main .total strong').waitFor()
    const { cls, interactionMs } = await page.evaluate(() => window.goftiPerformance)
    return { locale, ...sizes, lcpMs, cls, maxSampledInteractionMs: interactionMs || '<16' }
  } finally {
    await context.close()
  }
}

const browser = await chromium.launch()
try {
  console.log('Cold Chromium at 390×844, 4× CPU slowdown, 150 ms latency, 1.6 Mbps down and 0.75 Mbps up. Sizes in bytes.')
  for (const locale of ['fr', 'ar']) {
    const result = await measure(browser, locale)
    const overBudget = Object.keys(budget).filter(key => result[key] > budget[key])
    console.log(JSON.stringify({ ...result, overBudget }))
    if (overBudget.length) process.exitCode = 1
  }
} finally {
  await browser.close()
}
