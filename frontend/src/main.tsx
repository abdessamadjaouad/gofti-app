import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { loadCoverage, lookupProducts, type Product } from './api'
import { addProduct, money, repriceBasket, snapshotEstimate, summarize, type Basket, type Estimate } from './basket'
import { BasketView } from './BasketView'
import { Catalog } from './Catalog'
import { CityPicker } from './CityPicker'
import { ConfirmDialog } from './ConfirmDialog'
import { HistoryView } from './HistoryView'
import { Icon } from './Icon'
import { SettingsView } from './SettingsView'
import { emptyHousehold, persistHousehold, restoreHousehold, type Household } from './storage'
import { applyLocale, copy, LocaleContext, localeFromPath, localePreference, localizedName, localizedSource, productCount, useCopy, type Locale, type Message } from './locale'
import './style.css'

const tabs = [
  { id: 'accueil', label: 'home', icon: 'home' },
  { id: 'panier', label: 'basket', icon: 'basket' },
  { id: 'historique', label: 'history', icon: 'clock' },
  { id: 'plus', label: 'settings', icon: 'gear' },
] as const

// Both layouts share these links and the same active tab. CSS shows the copy
// that belongs to the current viewport.
function AppNavigation({ tab, className }: { tab: typeof tabs[number]['id']; className: string }) {
  const { t } = useCopy()
  return <nav class={className} aria-label={t('navigation')}>
    {tabs.map(item => <a key={item.id} href={'#' + item.id} aria-current={tab === item.id ? 'page' : undefined}>
      <Icon name={item.icon} /><span>{t(item.label)}</span>
    </a>)}
  </nav>
}

const storageError = 'storageError'
type Coverage = Awaited<ReturnType<typeof loadCoverage>>
type CoverageState = { status: 'loading' }
  | { status: 'error'; connectionLost: boolean }
  | { status: 'ready'; data: Coverage }

// Read saved data once at startup. If the browser blocks access or the saved JSON is
// broken, show a message and start with an empty basket.
function readInitialState(): { household: Household; message: Message | '' } {
  try {
    return { household: restoreHousehold(), message: '' }
  } catch {
    return { household: emptyHousehold, message: 'storageReadError' }
  }
}

// Keep loading, success and failure distinct so the screen can offer a retry. Cleanup
// aborts the old request when we retry or leave.
function useCoverage(online: boolean) {
  const [state, setState] = useState<CoverageState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    setState({ status: 'loading' })
    loadCoverage(controller.signal).then(
      data => { if (!controller.signal.aborted) setState({ status: 'ready', data }) },
      error => {
        // navigator.onLine can stay true when the browser can't reach the server.
        if (!controller.signal.aborted) setState({ status: 'error', connectionLost: error instanceof TypeError })
      },
    )
    return () => controller.abort()
  }, [attempt, online])

  return { state, retry: () => setAttempt(attempt + 1) }
}

// Use the URL fragment as the active tab so browser Back and bookmarked tabs work
// without a routing library.
function currentTab() {
  const hash = location.hash.slice(1)
  return tabs.find(tab => tab.id === hash)?.id ?? 'accueil'
}

// Browser events tell us when to offer online actions again. The API can
// still fail while connected, so each request handles its own errors too.
function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  return online
}

// App owns shared state because the catalog, basket and history all use it. Start at
// add() below to follow a click on the catalog’s plus button.
function App() {
  const [initial] = useState(readInitialState)
  const [household, setHousehold] = useState(initial.household)
  const [message, setMessage] = useState(initial.message)
  const [tab, setTab] = useState(currentTab)
  const [locale, setLocale] = useState(localeFromPath)
  const { t } = copy(locale)
  const [confirmation, setConfirmation] = useState<{ question: Message; resolve: (accepted: boolean) => void } | null>(null)
  const deviceOnline = useOnlineStatus()
  const { state: coverage, retry } = useCoverage(deviceOnline)
  const online = deviceOnline && !(coverage.status === 'error' && coverage.connectionLost)
  const [busy, setBusy] = useState(false)
  const priceRequest = useRef<AbortController | null>(null)
  const theme = household.theme ?? 'system'
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme === 'dark' || (theme === 'system' && systemDark)

  useEffect(() => () => priceRequest.current?.abort(), [])
  useEffect(() => {
    // Keep the system preference current so switching back to it is immediate.
    const media = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => setSystemDark(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => { applyLocale(locale) }, [locale])
  useEffect(() => {
    // Back can change the locale without unmounting the basket or history.
    const syncLocale = () => setLocale(localeFromPath())
    window.addEventListener('popstate', syncLocale)
    return () => window.removeEventListener('popstate', syncLocale)
  }, [])

  // Push a matching locale URL and retain the mounted app and current tab.
  function changeLocale(next: Locale) {
    if (next === locale) return
    try { localStorage.setItem(localePreference, next) } catch { /* The URL still works when storage is blocked. */ }
    window.history.pushState(null, '', '/' + next + '/app/' + location.search + location.hash)
    setLocale(next)
  }

  // Resolve the shopper's decision once the localized dialog closes.
  function ask(question: Message): Promise<boolean> {
    return new Promise(resolve => setConfirmation({ question, resolve }))
  }

  useEffect(() => {
    // The browser fires this when the URL fragment changes, including when you press
    // Back. Keep a storage error visible across tabs.
    function syncTab() {
      setTab(currentTab())
      setMessage(previous => previous === storageError ? previous : '')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', syncTab)
    return () => window.removeEventListener('hashchange', syncTab)
  }, [])

  const data = coverage.status === 'ready' ? coverage.data : null
  const { basket, history } = household
  const cities = data?.cities ?? []
  const chosenId = basket?.city.id ?? household.cityId
  const city = cities.find(item => item.id === chosenId) ?? (basket ? undefined : cities[0])

  // Write the whole household in one browser record so the basket and history
  // are restored together. The caller decides how to handle a failed write.
  function storeHousehold(next: Household): boolean {
    try {
      persistHousehold(next)
      return true
    } catch {
      setMessage(storageError)
      return false
    }
  }

  // Keep basket edits usable in memory even if the browser cannot save them.
  function updateHousehold(next: Household) {
    if (storeHousehold(next)) setMessage('')
    setHousehold(next)
  }

  // Confirm a history change only after it has been stored. Otherwise a deleted
  // estimate could appear to be gone and then come back on reload.
  function updateHistory(next: Estimate[], successMessage: Message): boolean {
    const updated = { ...household, history: next }
    if (!storeHousehold(updated)) return false
    setHousehold(updated)
    setMessage(successMessage)
    return true
  }

  // Replace the city, prices and basket together after lookup succeeds.
  // Until then the basket is read-only so a response can't overwrite an edit.
  async function refreshPrices(previous: Basket, targetCityId: number, fromHistory: boolean) {
    if (priceRequest.current || !online || !previous.lines.length) return
    const request = new AbortController()
    priceRequest.current = request
    setBusy(true)
    setMessage('')
    try {
      const lookup = await lookupProducts(targetCityId, previous.lines.map(line => line.id), request.signal)
      if (request.signal.aborted) return
      const refreshed = repriceBasket(
        previous, lookup.city, lookup.publication.source, lookup.publication.dataset_version, lookup.products, lookup.publication.source_ar,
      )
      updateHousehold({ ...household, cityId: lookup.city.id, basket: refreshed })
      if (lookup.publication.dataset_version !== data?.publication.dataset_version) retry()
      if (fromHistory) location.hash = 'panier'
    } catch {
      if (!request.signal.aborted) {
        setMessage('refreshError')
      }
    } finally {
      priceRequest.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  // An empty basket can switch right away. A filled basket needs the new prices first.
  function selectCity(id: number) {
    if (priceRequest.current || !online || id === city?.id || !cities.some(item => item.id === id)) return
    if (basket) void refreshPrices(basket, id, false)
    else updateHousehold({ ...household, cityId: id })
  }

  // Reuse the quantities in the current shopping city. Leave the saved record
  // alone and confirm before replacing an existing active basket.
  async function reuseEstimate(estimate: Estimate) {
    if (priceRequest.current || !online) return
    const target = city ?? cities.find(item => item.id === estimate.basket.city.id) ?? cities[0]
    if (!target) {
      setMessage('reuseNoCity')
      return
    }
    if (basket && !(await ask('confirmReuse'))) return
    void refreshPrices(estimate.basket, target.id, true)
  }

  // Use the city and reference period already on the basket. If the source or year
  // changed, ask the shopper to start a fresh basket. Repricing is planned in
  // PROJECT_PLAN.md.
  function add(product: Product) {
    if (!city || !data || priceRequest.current) return
    const { source, dataset_version: datasetVersion } = data.publication
    if (basket && (basket.city.reference_year !== product.reference_period || basket.source !== source
      || (basket.datasetVersion && basket.datasetVersion !== datasetVersion))) {
      setMessage('stale')
      return
    }
    const activeBasket = basket ?? { city, source, source_ar: data.publication.source_ar, datasetVersion, lines: [] }
    try {
      updateHousehold({ ...household, cityId: city.id, basket: addProduct(activeBasket, product) })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      setMessage('quantityMax')
    }
  }

  // The editor has already validated the quantity in BasketView.tsx. Replace the
  // changed line so the next render sees the new basket.
  function setQuantity(id: number, quantity: number) {
    if (!basket || priceRequest.current) return
    const lines = basket.lines.map(line => line.id === id ? { ...line, quantity } : line)
    updateHousehold({ ...household, basket: { ...basket, lines } })
  }

  // Use the product ID because names can repeat. When the last line goes, drop the
  // active basket so the city can be changed again.
  function remove(id: number) {
    if (!basket || priceRequest.current) return
    const lines = basket.lines.filter(line => line.id !== id)
    updateHousehold({ ...household, basket: lines.length ? { ...basket, lines } : null })
  }

  // Clearing the working basket leaves saved estimates available in History.
  async function clearBasket() {
    if (!priceRequest.current && await ask('confirmClear')) {
      updateHousehold({ ...household, basket: null })
    }
  }

  // Copy the basket through snapshotEstimate() in basket.ts before adding it to
  // history. Future edits belong to the active basket.
  function save() {
    if (!basket?.lines.length || priceRequest.current) return
    const estimate = snapshotEstimate(basket, new Date().toISOString())
    updateHistory([estimate, ...history], 'saved')
  }

  // Remove the selected record only. Two estimates can share the same timestamp.
  async function deleteEstimate(estimate: Estimate): Promise<boolean> {
    if (priceRequest.current || !(await ask('confirmDelete'))) return false
    return updateHistory(history.filter(item => item !== estimate), 'deleted')
  }

  // Users can remove local history without losing their active shopping basket.
  async function clearHistory() {
    if (!priceRequest.current && await ask('confirmClearHistory')) {
      updateHistory([], 'historyCleared')
    }
  }

  // Store the appearance alongside the basket so it follows the same local
  // persistence rules and defaults to the device setting for older records.
  function changeTheme(next: Household['theme']) {
    if (!priceRequest.current) updateHousehold({ ...household, theme: next })
  }

  const footer = basket ? summarize(basket.lines) : null
  const logo = '/gofti-logo' + (locale === 'ar' ? '-ar' : '') + (dark ? '-dark' : '') + '.svg'
  return (
    <LocaleContext.Provider value={locale}><div class="app">
      <header class="hero">
        <div class="app-header">
          <a class="brand" href="#accueil">
            <img src={logo} alt={t('brandHome')} width={locale === 'ar' ? 144 : 170} height="51" />
          </a>
          <AppNavigation tab={tab} className="desktop-nav" />
          <div class="app-header-links">
            <div class="language-switch" aria-label={t('language')}>
              {(['fr', 'ar'] as const).map(option => <a key={option} lang={option} dir={option === 'ar' ? 'rtl' : 'ltr'}
                href={'/' + option + '/app/' + location.search + location.hash} aria-current={locale === option ? 'true' : undefined}
                onClick={event => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  changeLocale(option)
                }}>{option === 'fr' ? 'Français' : 'العربية'}</a>)}
            </div>
            <a class="site-button site-button-small" href={'/' + locale + '/'}>{t('discover')} <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        {tab === 'accueil' && <>
          <div class="app-intro">
            <h1>{t('prepare')}</h1>
            <p>{t('budget')}</p>
          </div>
        </>}
      </header>
      <main class={tab === 'accueil' ? 'catalog-layout' : 'app-content'}>
        <div class="app-view">
          {!online && <p class="notice" role="status">{t('offlineApp')}</p>}
          {busy && <p class="notice" role="status">{t('refreshing')}</p>}
          {tab === 'accueil' && <>
            {data && <p class="source">{localizedSource(locale, data.publication.source, data.publication.source_ar)}
              {city && <> · {t('reference', { year: city.reference_year })}</>}</p>}
            {online && coverage.status === 'loading' && <p role="status">{t('loadingCities')}</p>}
            {online && coverage.status === 'error' && <><p>{t('citiesError')}</p><button onClick={retry}>{t('retry')}</button></>}
            {cities.length > 0 && <CityPicker city={city} cities={cities} disabled={busy || !online} onChange={selectCity} />}
            {online && data && city && <Catalog key={city.id} cityId={city.id} categories={data.categories} busy={busy} add={add} />}
            {!online && <>
              <p>{t('reconnect')}</p>
              {deviceOnline && <button onClick={retry}>{t('checkConnection')}</button>}
            </>}
            {online && data && !city && <p>{cities.length ? t('chooseCityPrices') : t('noCities')}</p>}
          </>}
          {tab === 'panier' && <BasketView basket={basket} update={setQuantity} remove={remove} clear={clearBasket} save={save}
            busy={busy} refresh={online && basket && city ? () => void refreshPrices(basket, city.id, false) : undefined} />}
          {tab === 'historique' && <HistoryView estimates={history} remove={deleteEstimate} reuse={reuseEstimate} busy={busy} online={online} />}
          {tab === 'plus' && <SettingsView theme={theme} setTheme={changeTheme} city={city} cities={cities}
            selectCity={selectCity} publication={data?.publication} disableNetwork={busy || !online}
            busy={busy} clearHistory={history.length ? clearHistory : undefined} />}
          {message && <p class="notice" role="status">{t(message)}</p>}
        </div>
        {tab === 'accueil' && <aside class="desktop-basket panel" aria-label={t('basketSummary')}>
          <span class="option-icon"><Icon name="basket" /></span>
          <h2>{t('myBasket')}</h2>
          {basket && footer ? <>
            <ul>{basket.lines.slice(0, 4).map(line => <li key={line.id}>{localizedName(locale, line, 'product')}</li>)}</ul>
            {basket.lines.length > 4 && <p>{productCount(locale, basket.lines.length - 4, true)}</p>}
            <div class="total" aria-live="polite">
              <span>{footer.complete ? t('estimated') : t('subtotal')}</span><strong><bdi>{money(footer.subtotal, locale)}</bdi></strong>
            </div>
            <a class="basket-preview-link" href="#panier">{t('viewBasket')} <Icon name="arrow" /></a>
          </> : <p>{t('basketPrompt')}</p>}
        </aside>}
      </main>
      <footer>
        {tab === 'accueil' && basket && footer && <div class="basket-bar" aria-live="polite">
          <div><small>{footer.complete ? t('estimated') : t('subtotal')}</small><strong><bdi>{money(footer.subtotal, locale)}</bdi></strong></div>
          <a href="#panier">{t('viewBasket')} <Icon name="arrow" /></a>
        </div>}
        <AppNavigation tab={tab} className="mobile-nav" />
      </footer>
      {confirmation && <ConfirmDialog message={t(confirmation.question)} finish={accepted => {
        setConfirmation(null)
        confirmation.resolve(accepted)
      }} />}
    </div></LocaleContext.Provider>
  )
}

render(<App />, document.getElementById('app')!)

// Cache only production assets so an old development bundle never hides edits.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('Gofti could not prepare offline access.', error)
  })
}
