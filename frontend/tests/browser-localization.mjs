import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const origin = process.env.GOFTI_PREVIEW_URL || 'http://localhost:4173'
const captures = process.env.GOFTI_REVIEW_DIR

// Return all visible labels and metadata that could leak French on Arabic pages.
function shopperCopy() {
  const nodes = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement
    if (!element || element.closest('[lang="fr"], script, style, [hidden], [aria-hidden="true"]')) continue
    if (element.getClientRects().length) nodes.push(node.textContent)
  }
  for (const element of document.querySelectorAll('[aria-label], [alt], [placeholder]')) {
    if (!element.getClientRects().length || element.closest('[lang="fr"]')) continue
    for (const name of ['aria-label', 'alt', 'placeholder']) nodes.push(element.getAttribute(name))
  }
  nodes.push(document.title, document.querySelector('meta[name="description"]')?.content)
  return nodes.filter(Boolean)
}

// Deliberately test a leaked French sentence so the guard cannot silently pass it.
function checkArabic(strings) {
  for (const value of strings) {
    const remainder = value.replace(/\b(?:HCP|iPhone)\b/g, '')
    assert(!/\p{Script=Latin}/u.test(remainder), 'Unexpected Latin-script UI copy: ' + value.trim())
  }
}
assert.throws(() => checkArabic(['ابحث', 'Votre panier est vide.']), /Unexpected Latin/)
assert.throws(() => checkArabic(['حول Gofti']), /Unexpected Latin/)

// Test text rectangles, since box width alone misses cut-off button labels.
async function checkFit(page) {
  const failures = await page.evaluate(() => {
    const out = []
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push('page overflow')
    for (const control of document.querySelectorAll('button, a.site-button, .language-switch a, nav a, .basket-preview-link')) {
      if (!control.getClientRects().length || control.closest('[aria-hidden="true"]')) continue
      const bounds = control.getBoundingClientRect()
      const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim() || node.parentElement?.closest('[aria-hidden="true"]')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) {
          if (rect.x < bounds.x - 1 || rect.right > bounds.right + 1 ||
              rect.y < bounds.y - 1 || rect.bottom > bounds.bottom + 1) out.push(control.textContent.trim())
        }
      }
    }
    return out
  })
  assert.deepEqual(failures, [], page.url())
}

// Keep screenshots optional so a normal test run adds no files to the repo.
async function capture(page, name) {
  if (!captures) return
  await mkdir(captures, { recursive: true })
  await page.screenshot({ path: captures + '/' + name + '.png', fullPage: true })
}

// Exercise the category picker through the same controls shoppers use.
async function checkCategory(page, locale, width) {
  const arabic = locale === 'ar'
  const label = arabic ? 'الفئة' : 'Catégorie'
  const title = arabic ? 'اختر فئة' : 'Choisir une catégorie'
  const all = arabic ? 'جميع الفئات' : 'Toutes les catégories'
  const fruits = arabic ? 'الفواكه' : 'Fruits'
  const picker = page.getByRole('button', { name: new RegExp('^' + label + ' ') })
  const dialog = page.getByRole('dialog', { name: title })
  await picker.focus()
  await page.keyboard.press('Enter')
  await dialog.getByRole('button', { name: all, pressed: true }).waitFor()
  if (arabic) checkArabic(await page.evaluate(shopperCopy))
  await checkFit(page)
  await capture(page, locale + '-category-' + width)
  const filtered = page.waitForResponse(response => {
    const url = new URL(response.url())
    return url.pathname === '/api/v1/products' && url.searchParams.has('category_id') && response.ok()
  })
  await dialog.getByRole('button', { name: fruits, exact: true }).click()
  const result = await filtered
  assert.equal(new URL(result.url()).searchParams.get('offset'), '0')
  await page.locator('.products .product').first().waitFor()
  const productCategories = await page.locator('.product-copy > small').allTextContents()
  assert(productCategories.length > 0 && productCategories.every(category => category === fruits))
  await picker.click()
  await dialog.getByRole('button', { name: fruits, exact: true, pressed: true }).waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await picker.evaluate(element => document.activeElement === element), true)
  await picker.click()
  await dialog.getByRole('button', { name: all, exact: true }).click()
  await page.getByRole('button', { name: label + ' ' + all, exact: true }).waitFor()
  await page.locator('.products .product').first().waitFor()
}

// Smoke all public entry points at desktop and 320px and check both document attributes.
async function checkPages(context) {
  const page = await context.newPage()
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 840 })
    for (const locale of ['fr', 'ar']) {
      for (const [path, name] of [['/', 'landing'], ['/donnees/#credits', 'data'], ['/app/', 'catalogue']]) {
        await page.goto(origin + '/' + locale + path)
        if (name === 'catalogue') await page.locator('.products .product').first().waitFor()
        await page.evaluate(() => document.fonts.ready.then(() => true))
        assert.equal(await page.locator('html').getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr')
        assert.equal(await page.locator('html').getAttribute('lang'), locale + '-MA')
        assert.equal(await page.locator('link[hreflang="ar-MA"]').count(), 1)
        assert.equal(await page.locator('link[hreflang="fr-MA"]').count(), 1)
        const logo = locale === 'ar' ? '/gofti-logo-ar.svg' : '/gofti-logo.svg'
        assert.equal(await page.locator('header img').getAttribute('src'), logo)
        assert.match(await page.title(), locale === 'ar' ? /^قفتي/ : /^Gofti/)
        if (locale === 'ar') checkArabic(await page.evaluate(shopperCopy))
        if (locale === 'ar' && name === 'landing') {
          await page.getByRole('heading', { name: 'عرف ثمن قفتك وخطط لميزانيتك' }).waitFor()
        }
        if (name === 'catalogue') {
          const href = await page.locator('link[rel="manifest"]').getAttribute('href')
          const manifest = await page.request.get(new URL(href, page.url()).href)
          const install = await manifest.json()
          assert.equal(install.short_name, locale === 'ar' ? 'قفتي' : 'Gofti')
          assert.equal(install.start_url, '/' + locale + '/app/')
          assert.equal(install.display, 'standalone')
          assert.equal(install.id, '/')
          const discover = page.getByRole('link', { name: locale === 'ar' ? 'تعرّف على قفتي' : 'Découvrir Gofti', exact: true })
          assert.equal(await discover.getAttribute('href'), '/' + locale + '/')
          assert(await discover.evaluate(link => link.previousElementSibling?.classList.contains('language-switch') &&
            getComputedStyle(link).backgroundColor === 'rgb(22, 101, 52)'))
          await checkCategory(page, locale, width)
        }
        await checkFit(page)
        if (locale === 'ar' || width === 320) {
          await capture(page, locale + '-' + name + '-' + width)
        }
      }
    }
  }
  await page.goto(origin + '/fr/donnees/#credits')
  await page.getByRole('link', { name: 'العربية', exact: true }).click()
  await page.waitForURL('**/ar/donnees/#credits')
  await page.goto(origin + '/donnees/')
  await page.waitForURL('**/fr/donnees/')
  await page.goto(origin + '/fr/')
  assert.equal(new URL(page.url()).pathname, '/fr/')
  await page.close()
}

// Exercise the temporary basket, language switch, History preview and share fallback.
async function checkBasket(context) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 320, height: 800 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new DOMException('Unavailable', 'NotAllowedError')) },
    })
  })
  await page.goto(origin + '/ar/app/')
  await page.evaluate(() => {
    localStorage.setItem('gofti.locale', 'ar')
    localStorage.setItem('gofti.household.v1', JSON.stringify({ version: 1, cityId: 2, basket: null, history: [], theme: 'dark' }))
  })
  const legacyRecords = await page.evaluate(() => ({ ...localStorage }))
  await page.getByRole('button', { name: /المدينة/ }).click()
  await page.getByRole('button', { name: 'الدار البيضاء', exact: true }).click()
  const search = page.getByRole('searchbox')
  await search.fill('موسكا')
  await page.getByRole('button', { name: 'أضف الجزر — موسكا' }).click()
  await page.getByRole('link', { name: 'عرض سلتي', exact: true }).click()
  await page.getByRole('button', { name: /تعديل كمية/ }).click()
  const quantity = page.getByRole('textbox', { name: /الكمية/ })
  await quantity.fill('٠')
  await page.getByText(/أدخل كمية أكبر من صفر/).waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await checkFit(page)
  await quantity.fill('٠٫٥')
  await page.getByRole('button', { name: 'تطبيق' }).click()
  const total = page.locator('main .total strong')
  await total.getByText('6,00 د.م.').waitFor()
  await page.getByRole('button', { name: 'إفراغ السلة' }).click()
  await page.getByRole('dialog', { name: /إفراغ السلة/ }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('button', { name: 'إفراغ السلة' }).evaluate(element => document.activeElement === element), true)
  await checkFit(page)
  await capture(page, 'ar-basket-320')
  await page.getByRole('button', { name: /مشاركة السلة/ }).click()
  const share = page.getByRole('dialog')
  await share.getByRole('textbox').waitFor()
  assert.match(await share.getByRole('textbox').inputValue(), /الدار البيضاء[\s\S]*الجزر[\s\S]*6,00/)
  await share.getByRole('button', { name: /نسخ/ }).click()
  assert.equal(await share.getByRole('textbox').evaluate(field => field.selectionEnd > field.selectionStart), true)
  checkArabic(await page.evaluate(shopperCopy))
  await checkFit(page)
  await page.keyboard.press('Escape')
  await share.waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('button', { name: /مشاركة السلة/ }).evaluate(button => button === document.activeElement), true)

  await page.getByRole('link', { name: 'Français', exact: true }).click()
  await page.waitForURL('**/fr/app/#panier')
  await total.getByText('6,00 MAD').waitFor()
  await checkFit(page)
  await page.goBack()
  await page.waitForURL('**/ar/app/#panier')
  await total.getByText('6,00 د.م.').waitFor()
  checkArabic(await page.evaluate(shopperCopy))

  await page.getByRole('navigation').getByRole('link', { name: 'السجل', exact: true }).click()
  await page.getByRole('heading', { name: 'السجل', exact: true }).waitFor()
  await page.getByText('متاح قريبًا', { exact: true }).waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await page.getByRole('link', { name: 'Français', exact: true }).click()
  await page.waitForURL('**/fr/app/#historique')
  await page.getByRole('heading', { name: 'Historique', exact: true }).waitFor()
  await checkFit(page)

  await page.getByRole('navigation').getByRole('link', { name: 'Plus', exact: true }).click()
  await page.getByRole('button', { name: /Apparence/ }).click()
  await page.getByRole('button', { name: 'Sombre', exact: true }).click()
  await page.locator('html[data-theme="dark"]').waitFor()
  await page.getByRole('button', { name: /À propos/ }).click()
  await page.getByRole('heading', { name: 'À propos de Gofti' }).waitFor()
  await checkFit(page)
  await page.getByRole('button', { name: 'Retour aux réglages' }).click()
  await page.getByRole('button', { name: /Installation/ }).click()
  await page.getByRole('heading', { name: /Install/ }).first().waitFor()
  await page.getByRole('navigation').getByRole('link', { name: 'Panier', exact: true }).click()
  await total.getByText('6,00 MAD').waitFor()
  page.on('dialog', dialog => dialog.accept())
  await page.reload()
  await page.getByText('Votre panier est vide.', { exact: true }).waitFor()
  await page.locator('html[data-theme="light"]').waitFor()
  assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), legacyRecords)
  await page.close()
}

// A missing price must leave the basket incomplete, even when a product can be added.
async function checkMissingPrice(context) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 320, height: 800 })
  await page.route('**/api/v1/products?*', async route => {
    const response = await route.fetch()
    const products = await response.json()
    const unavailable = products.map(product => ({ ...product, price_milli_mad: null }))
    await route.fulfill({ response, json: unavailable })
  })
  await page.goto(origin + '/ar/app/')
  await page.getByRole('searchbox').fill('موسكا')
  await page.getByText('السعر غير متاح', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'أضف الجزر — موسكا' }).click()
  await page.getByRole('link', { name: 'عرض سلتي', exact: true }).click()
  await page.getByText('التقدير غير مكتمل لأن بعض الأسعار غير متاحة.').waitFor()
  await page.getByText('مجموع الأسعار المتاحة').waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await checkFit(page)
  await page.close()
}

// Use the Casablanca fixture explicitly because the multi-city demo starts
// at the first available city.
async function selectCasablanca(page) {
  await page.getByRole('button', { name: /^Ville / }).click()
  await page.getByRole('button', { name: 'Casablanca', exact: true }).click()
}

// Model the pilot by serving only Casablanca from the synthetic multi-city snapshot.
async function checkSoleCity(context) {
  const page = await context.newPage()
  await page.route('**/api/v1/coverage', async route => {
    const response = await route.fetch()
    const coverage = await response.json()
    await route.fulfill({ response, json: {
      ...coverage, cities: coverage.cities.filter(city => city.name === 'Casablanca'),
    } })
  })
  await page.goto(origin + '/fr/app/')
  await page.getByRole('button', { name: /^Ville .*Casablanca/ }).waitFor()
  await page.locator('.products .product').first().waitFor()
  await page.close()
}

// Recover from a server error and a real browser offline event without remounting
// the basket. A synthetic publication update changes 0.5 kg from 6 to 7 MAD.
async function checkRecovery(context) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 320, height: 800 })
  let startupFailure = true
  let version = 'demo-5'
  let newPrice = 14000
  await page.route('**/api/v1/coverage', async route => {
    if (startupFailure) return route.fulfill({ status: 503, json: { detail: 'Synthetic service failure' } })
    if (version === 'demo-5') return route.continue()
    const response = await route.fetch()
    const coverage = await response.json()
    await route.fulfill({ response, json: {
      ...coverage, publication: { ...coverage.publication, dataset_version: version },
    } })
  })
  await page.route('**/api/v1/products?*', async route => {
    if (version === 'demo-5') return route.continue()
    const response = await route.fetch()
    await route.fulfill({
      response, headers: { ...response.headers(), 'x-gofti-dataset-version': version },
    })
  })
  await page.route('**/api/v1/products/lookup?*', async route => {
    const response = await route.fetch()
    const body = await response.json()
    if (version === 'demo-5') return route.fulfill({ response })
    await route.fulfill({ response, json: {
      ...body,
      publication: { ...body.publication, dataset_version: version },
      products: body.products.map(product => ({
        ...product, price_milli_mad: product.id === 1 ? newPrice : product.price_milli_mad,
      })),
    } })
  })
  await page.goto(origin + '/fr/app/')
  const retry = page.getByRole('button', { name: 'Réessayer', exact: true })
  await retry.waitFor()
  await page.getByText(/Le service est momentanément indisponible/).waitFor()
  assert.equal(await page.getByRole('searchbox').isVisible(), false)
  startupFailure = false
  await retry.click()
  await selectCasablanca(page)
  await page.getByRole('searchbox').fill('Muscates')
  await page.getByRole('button', { name: 'Ajouter Carottes — Muscates', exact: true }).click()
  await page.getByRole('link', { name: 'Voir mon panier', exact: true }).click()
  await page.getByRole('button', { name: /Modifier la quantité/ }).click()
  await page.getByRole('textbox', { name: /Quantité/ }).fill('0,5')
  await page.getByRole('button', { name: 'Appliquer' }).click()
  const total = page.locator('main .total strong')
  await total.getByText('6,00 MAD').waitFor()
  await context.setOffline(true)
  await retry.waitFor()
  await page.getByText(/^Hors connexion\./).waitFor()
  assert.equal(await total.isVisible(), false)
  await checkFit(page)
  const failed = page.waitForEvent('requestfailed', request => new URL(request.url()).pathname === '/api/v1/coverage')
  await retry.click()
  await failed
  await retry.waitFor()
  assert.equal(await total.isVisible(), false)
  // A phone can reconnect to Wi-Fi while Gofti is still unreachable. Keep
  // the shopper's basket paused even when the browser reports being online.
  startupFailure = true
  await context.setOffline(false)
  await page.getByText(/Le service est momentanément indisponible/).waitFor()
  assert.equal(await total.isVisible(), false)
  await context.setOffline(true)
  await page.getByText(/^Hors connexion\./).waitFor()
  startupFailure = false
  version = 'demo-reconnect'
  await context.setOffline(false)
  await total.getByText('7,00 MAD').waitFor()
  await page.getByText('0,5 kg', { exact: true }).waitFor()
  await page.getByText('Les prix de votre panier ont été mis à jour.').waitFor()
  // Discover another publication through the catalog while the connection stays up.
  version = 'demo-online-update'
  newPrice = 16000
  await page.getByRole('link', { name: 'Accueil', exact: true }).click()
  await page.getByText('Les prix de votre panier ont été mis à jour.').waitFor()
  await page.getByRole('link', { name: 'Panier', exact: true }).click()
  await total.getByText('8,00 MAD').waitFor()
  await page.getByText('0,5 kg', { exact: true }).waitFor()
  await page.close()
}

// Wi-Fi can stay connected while an API request stalls without an HTTP response.
async function checkStartupTimeout(context) {
  const page = await context.newPage()
  let release
  const stalled = new Promise(resolve => { release = resolve })
  await page.route('**/api/v1/coverage', async route => {
    await stalled
    await route.continue().catch(() => {})
  })
  try {
    await page.goto(origin + '/fr/app/')
    const retry = page.getByRole('button', { name: 'Réessayer', exact: true })
    await retry.waitFor({ timeout: 20_000 })
    assert.equal(await page.getByRole('searchbox').isVisible(), false)
    release()
    await retry.click()
    await page.getByRole('searchbox').waitFor()
  } finally {
    release()
    await page.close()
  }
}

// A failed city lookup cannot change the city on an existing estimate. Other
// catalog failures keep their own retry and photo fallback.
async function checkCatalogFailures(context) {
  const page = await context.newPage()
  let searchFails = true
  await page.route('**/api/v1/products?*', route => {
    if (searchFails && new URL(route.request().url()).searchParams.get('q') === 'Muscates') {
      return route.fulfill({ status: 503, json: { detail: 'Synthetic search failure' } })
    }
    return route.continue()
  })
  await page.route('**/api/v1/products/lookup?*', route =>
    route.fulfill({ status: 503, json: { detail: 'Synthetic city lookup failure' } }))
  await page.route('**/images/carottes-demo.webp', route => route.abort())
  await page.goto(origin + '/fr/app/')
  await selectCasablanca(page)
  const search = page.getByRole('searchbox')
  await search.fill('Muscates')
  const retry = page.getByRole('button', { name: 'Réessayer', exact: true })
  await retry.waitFor()
  assert.equal(await search.isVisible(), true)
  searchFails = false
  await retry.click()
  const carrot = page.locator('.product').filter({ hasText: 'Carottes — Muscates' })
  await carrot.locator('.fallback').waitFor()
  await carrot.getByRole('button', { name: 'Ajouter Carottes — Muscates', exact: true }).click()
  await page.getByRole('button', { name: /^Ville .*Casablanca/ }).click()
  await page.getByRole('button', { name: 'Rabat', exact: true }).click()
  await page.getByText(/Impossible d’actualiser les prix/).waitFor()
  await page.getByRole('button', { name: /^Ville .*Casablanca/ }).waitFor()
  await page.getByRole('link', { name: 'Voir mon panier', exact: true }).click()
  await page.locator('main .total strong').getByText('12,00 MAD').waitFor()
  await page.close()
}

// Only the localized connection page should reopen offline under the worker.
async function checkOfflineLaunch(context) {
  for (const locale of ['fr', 'ar']) {
    const appUrl = origin + '/' + locale + '/app/'
    const setup = await context.newPage()
    await setup.goto(appUrl)
    await setup.locator('.products .product').first().waitFor()
    await setup.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    await setup.close()
    await context.setOffline(true)
    const page = await context.newPage()
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(appUrl)
    const retry = page.getByRole('link', { name: locale === 'ar' ? 'إعادة المحاولة' : 'Réessayer', exact: true })
    await retry.waitFor()
    assert.equal(await page.locator('html').getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr')
    await page.getByRole('heading', { name: locale === 'ar' ? 'لا يوجد اتصال بالإنترنت' : 'Hors connexion' }).waitFor()
    await page.waitForFunction(() => document.querySelector('main img')?.naturalWidth > 0)
    assert.equal(await page.getByRole('searchbox').count(), 0)
    assert.equal(await page.locator('.products .product').count(), 0)
    await checkFit(page)
    await capture(page, locale + '-connection-320')
    await context.setOffline(false)
    await retry.click()
    await page.locator('.products .product').first().waitFor()
    await page.close()
  }
}

// Stub only the OS boundary. Gofti still creates the actual localized share text.
async function checkNativeShare(context) {
  const page = await context.newPage()
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async payload => {
        window.goftiSharePayload = payload
        if (window.goftiCancelShare) throw new DOMException('Dismissed', 'AbortError')
      },
    })
  })
  await page.goto(origin + '/fr/app/')
  await selectCasablanca(page)
  await page.getByRole('searchbox').fill('Muscates')
  await page.getByRole('button', { name: 'Ajouter Carottes — Muscates', exact: true }).click()
  await page.getByRole('link', { name: 'Voir mon panier', exact: true }).click()
  const share = page.getByRole('button', { name: 'Partager le panier', exact: true })
  await share.click()
  const payload = await page.evaluate(() => window.goftiSharePayload)
  assert.match(payload.text, /Casablanca[\s\S]*Carottes[\s\S]*12,00\sMAD/)
  await page.evaluate(() => {
    window.goftiSharePayload = null
    window.goftiCancelShare = true
  })
  await share.click()
  await page.waitForFunction(() => Boolean(window.goftiSharePayload))
  assert.equal(await page.getByRole('dialog').isVisible(), false)
  await page.locator('main .total strong').getByText('12,00 MAD').waitFor()
  await page.close()
}

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ colorScheme: 'light' })
  await checkPages(context)
  await checkBasket(context)
  await checkOfflineLaunch(context)
  const apiScenarios = await browser.newContext({ serviceWorkers: 'block' })
  await checkSoleCity(apiScenarios)
  await checkMissingPrice(apiScenarios)
  await checkRecovery(apiScenarios)
  await checkStartupTimeout(apiScenarios)
  await checkCatalogFailures(apiScenarios)
  await checkNativeShare(apiScenarios)
  console.log('Browser acceptance passed for bilingual routes, 320px layouts, session state, share fallback, connection recovery and missing prices.')
} finally {
  await browser.close()
}
