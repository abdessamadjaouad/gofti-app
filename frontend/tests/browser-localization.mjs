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
          assert.equal((await manifest.json()).short_name, locale === 'ar' ? 'قفتي' : 'Gofti')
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
  await page.waitForURL('**/ar/donnees/')
  await page.goto(origin + '/fr/')
  assert.equal(new URL(page.url()).pathname, '/fr/')
  await page.close()
}

// Exercise the populated app through visible controls, then check its cached shell.
async function checkBasket(context) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(origin + '/ar/app/')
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
  await page.getByRole('button', { name: 'حفظ التقدير' }).click()
  await page.getByRole('button', { name: 'إفراغ السلة' }).click()
  await page.getByRole('dialog', { name: /إفراغ السلة/ }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('button', { name: 'إفراغ السلة' }).evaluate(element => document.activeElement === element), true)
  await checkFit(page)
  await capture(page, 'ar-basket-320')
  await page.getByRole('navigation').getByRole('link', { name: 'السجل', exact: true }).click()
  await page.locator('.estimate-card').first().click()
  await page.getByRole('heading', { name: 'الدار البيضاء' }).waitFor()
  await page.getByRole('link', { name: 'Français', exact: true }).click()
  await page.waitForURL('**/fr/app/#historique')
  await page.getByRole('heading', { name: 'Casablanca' }).waitFor()
  await page.locator('main .total strong').getByText('6,00 MAD').waitFor()
  await checkFit(page)
  await page.goBack()
  await page.waitForURL('**/ar/app/#historique')
  await page.getByRole('heading', { name: 'الدار البيضاء' }).waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await page.getByRole('navigation').getByRole('link', { name: 'المزيد', exact: true }).click()
  await page.getByRole('button', { name: /المظهر/ }).click()
  await page.getByRole('button', { name: 'داكن', exact: true }).click()
  await page.locator('html[data-theme="dark"]').waitFor()
  assert.equal(await page.locator('header img').getAttribute('src'), '/gofti-logo-ar-dark.svg')
  await page.getByRole('button', { name: /حول قفتي/ }).click()
  await page.getByRole('heading', { name: 'حول قفتي' }).waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await checkFit(page)
  await page.getByRole('button', { name: 'العودة إلى الإعدادات' }).click()
  await page.getByRole('button', { name: /التثبيت والبيانات/ }).click()
  await page.getByRole('heading', { name: 'التثبيت والبيانات المحلية' }).waitFor()
  checkArabic(await page.evaluate(shopperCopy))
  await page.getByRole('link', { name: 'Français', exact: true }).click()
  await page.getByRole('heading', { name: 'Installation et données locales' }).waitFor()
  await page.getByRole('link', { name: 'العربية', exact: true }).click()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.goto(origin + '/#historique')
  await page.waitForURL('**/ar/app/#historique')
  await page.locator('.estimate-card').first().click()
  await page.locator('main .total strong').getByText('6,00 د.م.').waitFor()
  await page.waitForFunction(() => document.querySelector('header img')?.naturalWidth > 0)
  checkArabic(await page.evaluate(shopperCopy))
  await page.close()
  await context.setOffline(false)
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

const browser = await chromium.launch()
try {
  const context = await browser.newContext()
  await checkPages(context)
  await checkBasket(context)
  const missingPrice = await browser.newContext({ serviceWorkers: 'block' })
  await checkMissingPrice(missingPrice)
  console.log('Browser acceptance passed for both languages, Arabic copy, header links, category filtering, 320px controls, switching, history, offline startup and missing prices.')
} finally {
  await browser.close()
}
