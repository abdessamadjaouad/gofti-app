import { render } from 'preact'
import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { classifyFailure, loadCoverage, lookupProducts, type Product } from './api'
import { addProduct, money, repriceBasket, summarize, type Basket } from './basket'
import { BasketView } from './BasketView'
import { Catalog } from './Catalog'
import { CityPicker } from './CityPicker'
import { ConfirmDialog } from './ConfirmDialog'
import { HistoryView } from './HistoryView'
import { Icon } from './Icon'
import { SettingsView, type Theme } from './SettingsView'
import { applyLocale, copy, LocaleContext, localeFromPath, localizedName, localizedSource, productCount, useCopy, type Locale, type Message } from './locale'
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

type Coverage = Awaited<ReturnType<typeof loadCoverage>>
type Phase = 'loading' | 'ready' | 'offline' | 'service-error' | 'syncing'

// Use the URL fragment as the active tab so browser Back and bookmarked tabs work
// without a routing library. History stays a normal hash tab in V1.
function currentTab() {
  const hash = location.hash.slice(1)
  return tabs.find(tab => tab.id === hash)?.id ?? 'accueil'
}

// App owns the temporary basket, city, theme and connection phase in memory. Start at
// sync() below to follow startup and recovery, or add() to follow a catalog click.
function App() {
  const [basket, setBasket] = useState<Basket | null>(null)
  const basketRef = useRef<Basket | null>(null)
  const [data, setData] = useState<Coverage | null>(null)
  const dataRef = useRef<Coverage | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const phaseRef = useRef<Phase>('loading')
  const [deviceOnline, setDeviceOnline] = useState(navigator.onLine)
  const deviceOnlineRef = useRef(navigator.onLine)
  const [cityId, setCityId] = useState<number | null>(null)
  const [theme, setTheme] = useState<Theme>('system')
  const [message, setMessage] = useState<Message | ''>('')
  const [tab, setTab] = useState(currentTab)
  const [locale, setLocale] = useState(localeFromPath)
  const { t } = copy(locale)
  const [confirmation, setConfirmation] = useState<{ question: Message; resolve: (accepted: boolean) => void } | null>(null)
  const [busy, setBusy] = useState(false)
  const syncRequest = useRef<AbortController | null>(null)
  const priceRequest = useRef<AbortController | null>(null)
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = theme === 'dark' || (theme === 'system' && systemDark)

  // Mirror each state value in a ref so async recovery and event listeners read the
  // latest basket and coverage without restarting effects on every keystroke.
  function commitBasket(next: Basket | null) {
    basketRef.current = next
    setBasket(next)
  }

  // Keep the last good coverage for offline/tab continuity while remembering the
  // version that the rendered catalog and recovery compare against.
  function commitData(next: Coverage) {
    dataRef.current = next
    setData(next)
  }

  // Phase lives in a ref too because online/offline callbacks run outside render.
  function commitPhase(next: Phase) {
    phaseRef.current = next
    setPhase(next)
  }

  // Track the browser's reported connectivity separately from API outcomes.
  function commitDeviceOnline(next: boolean) {
    deviceOnlineRef.current = next
    setDeviceOnline(next)
  }

  // Load coverage before enabling shopping, and repeat the same flow for Retry and
  // browser reconnection. A changed publication reprices the same products and city
  // before estimates resume; until that succeeds the previous basket and city stay in
  // memory and estimates remain hidden. Aborting the old controller discards stale responses.
  async function sync() {
    syncRequest.current?.abort()
    priceRequest.current?.abort()
    priceRequest.current = null
    setBusy(false)
    const request = new AbortController()
    syncRequest.current = request
    commitPhase(dataRef.current ? 'syncing' : 'loading')
    setMessage('')
    try {
      const fresh = await loadCoverage(request.signal)
      if (request.signal.aborted) return
      const previous = basketRef.current
      let refreshed: Basket | null = previous
      let updated = false
      if (previous?.lines.length && previous.datasetVersion !== fresh.publication.dataset_version) {
        const lookup = await lookupProducts(previous.city.id, previous.lines.map(line => line.id), request.signal)
        if (request.signal.aborted) return
        // Keep catalog metadata and repriced basket tied to one publication. If a
        // snapshot changes between metadata and lookup, fail safely and let Retry
        // repeat the whole recovery instead of showing mixed versions.
        if (lookup.publication.dataset_version !== fresh.publication.dataset_version
          || lookup.city.id !== previous.city.id) {
          throw new Error('Publication changed during refresh')
        }
        refreshed = repriceBasket(previous, lookup.city, lookup.publication.source,
          lookup.publication.dataset_version, lookup.products, lookup.publication.source_ar)
        updated = true
      }
      if (request.signal.aborted) return
      commitData(fresh)
      if (refreshed && refreshed !== previous) {
        commitBasket(refreshed)
        setCityId(refreshed.city.id)
      }
      // A successful API response is also proof that the connection works, even if
      // the browser's online flag was stale when the shopper pressed Retry.
      commitDeviceOnline(true)
      commitPhase('ready')
      if (updated) setMessage('pricesUpdated')
    } catch (error) {
      if (request.signal.aborted) return
      const offline = !navigator.onLine || classifyFailure(error) === 'offline'
      commitPhase(offline ? 'offline' : 'service-error')
    } finally {
      if (syncRequest.current === request) syncRequest.current = null
    }
  }

  // Catalogue requests can discover a publication while the app is already online.
  // sync() reads the current basket and request state from refs.
  const handlePublicationChange = useCallback(() => { void sync() }, [])

  // Start the API gate once. Removing the effect aborts any pending startup fetch so
  // an unmounted or replaced app cannot update state.
  useEffect(() => {
    void sync()
    return () => {
      syncRequest.current?.abort()
      priceRequest.current?.abort()
    }
    // The initial sync reads current refs and stable setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Browser events pause shopping immediately when offline and retry the startup or
  // recovery flow in place when the browser reports a connection again. No timer polls.
  useEffect(() => {
    // Pause immediately and cancel in-flight work, keeping the basket intact.
    function handleOffline() {
      commitDeviceOnline(false)
      syncRequest.current?.abort()
      syncRequest.current = null
      priceRequest.current?.abort()
      priceRequest.current = null
      setBusy(false)
      setMessage('')
      commitPhase('offline')
    }
    // Treat browser reconnection like Retry so recovery needs no page reload.
    function handleOnline() {
      commitDeviceOnline(true)
      void sync()
    }
    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
    // Listeners stay mounted; commitX helpers update stable refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // Keep the system preference current so switching back to it is immediate.
    const media = matchMedia('(prefers-color-scheme: dark)')
    // Follow device appearance changes while the system theme is selected.
    const applySystemTheme = () => setSystemDark(media.matches)
    applySystemTheme()
    media.addEventListener('change', applySystemTheme)
    return () => media.removeEventListener('change', applySystemTheme)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => { applyLocale(locale) }, [locale])

  useEffect(() => {
    // Back can change the locale without unmounting the in-memory basket.
    // Read the language from the URL again after browser navigation.
    const syncLocale = () => setLocale(localeFromPath())
    window.addEventListener('popstate', syncLocale)
    return () => window.removeEventListener('popstate', syncLocale)
  }, [])

  // Push a matching locale URL and retain the mounted app, tab, basket and theme.
  // The URL is the source of truth, so no locale preference is written to storage.
  function changeLocale(next: Locale) {
    if (next === locale) return
    window.history.pushState(null, '', '/' + next + '/app/' + location.search + location.hash)
    setLocale(next)
  }

  // Resolve the shopper's decision once the localized dialog closes.
  function ask(question: Message): Promise<boolean> {
    return new Promise(resolve => setConfirmation({ question, resolve }))
  }

  // Confirm leaving only while the in-memory basket has at least one line; empty
  // baskets and in-app hash/locale navigation need no native prompt.
  const filled = Boolean(basket?.lines.length)
  useEffect(() => {
    if (!filled) return
    // Ask the browser to confirm leaving while the in-memory basket is nonempty.
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [filled])

  useEffect(() => {
    // The browser fires this when the URL fragment changes, including when you press
    // Back. Clear a transient message when moving to another tab.
    // Keep the visible tab aligned with the hash after Back or a direct link.
    function syncTab() {
      setTab(currentTab())
      setMessage('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', syncTab)
    return () => window.removeEventListener('hashchange', syncTab)
  }, [])

  const cities = data?.cities ?? []
  const activeCityId = basket?.city.id ?? cityId
  const city = cities.find(item => item.id === activeCityId) ?? (basket ? undefined : cities[0])
  const online = deviceOnline && phase === 'ready'
  const canShop = online && !busy

  // Reuse the quantities when changing city or refreshing prices. The previous city,
  // basket and prices remain unchanged on any failure, keeping the failure local to
  // the basket instead of replacing the whole app with an error screen.
  async function refreshPrices(previous: Basket, targetCityId: number) {
    if (priceRequest.current || !previous.lines.length) return
    if (!deviceOnlineRef.current || phaseRef.current !== 'ready') return
    const request = new AbortController()
    priceRequest.current = request
    setBusy(true)
    setMessage('')
    let refreshCoverage = false
    try {
      const lookup = await lookupProducts(targetCityId, previous.lines.map(line => line.id), request.signal)
      if (request.signal.aborted) return
      if (lookup.city.id !== targetCityId) throw new Error('Unexpected city in lookup response')
      const refreshed = repriceBasket(previous, lookup.city, lookup.publication.source,
        lookup.publication.dataset_version, lookup.products, lookup.publication.source_ar)
      commitBasket(refreshed)
      setCityId(lookup.city.id)
      // If the snapshot changed while shopping, refresh cities and categories after
      // the basket is repriced so the catalog cannot show a different publication.
      refreshCoverage = lookup.publication.dataset_version !== dataRef.current?.publication.dataset_version
    } catch {
      if (!request.signal.aborted) setMessage('refreshError')
    } finally {
      if (priceRequest.current === request) {
        priceRequest.current = null
        setBusy(false)
      }
    }
    if (refreshCoverage) void sync()
  }

  // An empty basket can switch immediately. A filled basket waits for new prices for
  // the requested city; the picker is disabled while that lookup is in flight.
  function selectCity(id: number) {
    if (!deviceOnlineRef.current || phaseRef.current !== 'ready' || priceRequest.current || busy) return
    const activeId = basketRef.current?.city.id ?? cityId ?? city?.id
    if (id === activeId) return
    if (!(dataRef.current?.cities ?? []).some(item => item.id === id)) return
    if (basketRef.current?.lines.length) void refreshPrices(basketRef.current, id)
    else setCityId(id)
  }

  // Add a catalog product using the current city and publication. The basket stays in
  // memory; if the catalog publication moved ahead, ask for a refresh instead of
  // silently mixing two price versions.
  function add(product: Product) {
    if (!city || !data || !deviceOnline || phase !== 'ready' || busy || priceRequest.current) return
    const { source, dataset_version: datasetVersion, source_ar } = data.publication
    if (basket && (basket.city.reference_year !== product.reference_period || basket.source !== source
      || basket.datasetVersion !== datasetVersion)) {
      setMessage('stale')
      return
    }
    const activeBasket = basket ?? { city, source, source_ar, datasetVersion, lines: [] }
    try {
      commitBasket(addProduct(activeBasket, product))
      setCityId(city.id)
      setMessage('')
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      setMessage('quantityMax')
    }
  }

  // The quantity editor validates input in BasketView.tsx. Shopping is paused offline
  // and during a price lookup so an in-flight response cannot overwrite an edit.
  function setQuantity(id: number, quantity: number) {
    if (!basketRef.current || !deviceOnlineRef.current || phaseRef.current !== 'ready' || priceRequest.current) return
    const current = basketRef.current
    commitBasket({ ...current, lines: current.lines.map(line => line.id === id ? { ...line, quantity } : line) })
  }

  // Match lines by product ID because names can repeat. Removing the last line drops
  // the basket but keeps the session city selection.
  function remove(id: number) {
    if (!basketRef.current || !deviceOnlineRef.current || phaseRef.current !== 'ready' || priceRequest.current) return
    const lines = basketRef.current.lines.filter(line => line.id !== id)
    commitBasket(lines.length ? { ...basketRef.current, lines } : null)
  }

  // Clear only after the localized confirmation, and re-check connectivity after the
  // dialog because the connection may drop while the shopper is deciding.
  async function clearBasket() {
    if (priceRequest.current || !deviceOnlineRef.current || phaseRef.current !== 'ready') return
    if (await ask('confirmClear')) {
      if (priceRequest.current || !deviceOnlineRef.current || phaseRef.current !== 'ready') return
      commitBasket(null)
      setMessage('')
    }
  }

  // Appearance is a session-only override; it edits React state, never storage, so a
  // reload or new app instance returns to the device theme.
  function changeTheme(next: Theme) {
    setTheme(next)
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
          {phase === 'offline' && <p class="notice" role="status">{t('offlineApp')}</p>}
          {phase === 'service-error' && <p class="notice" role="status">{t('serviceUnavailable')}</p>}
          {phase === 'syncing' && <p class="notice" role="status">{basket ? t('refreshing') : t('checkingConnection')}</p>}
          {busy && phase === 'ready' && <p class="notice" role="status">{t('refreshing')}</p>}
          {(phase === 'offline' || phase === 'service-error') &&
            <button class="secondary" onClick={() => void sync()}>{t('retry')}</button>}
          {tab === 'accueil' && <>
            {data && <p class="source">{localizedSource(locale, data.publication.source, data.publication.source_ar)}
              {city && <> · {t('reference', { year: city.reference_year })}</>}</p>}
            {phase === 'loading' && <p role="status">{t('loadingCities')}</p>}
            {phase === 'offline' && <p>{t('reconnect')}</p>}
            {cities.length > 0 && <CityPicker city={city} cities={cities} disabled={!canShop} onChange={selectCity} />}
            {online && data && city && <Catalog key={city.id} cityId={city.id}
              datasetVersion={data.publication.dataset_version} categories={data.categories} busy={busy}
              add={add} onPublicationChange={handlePublicationChange} />}
            {online && data && !city && <p>{cities.length ? t('chooseCityPrices') : t('noCities')}</p>}
          </>}
          {tab === 'panier' && <BasketView basket={basket} update={setQuantity} remove={remove} clear={clearBasket}
            busy={busy} paused={!online} refresh={online && basket && city ? () => void refreshPrices(basket, city.id) : undefined} />}
          {tab === 'historique' && <HistoryView />}
          {tab === 'plus' && <SettingsView theme={theme} setTheme={changeTheme} city={city} cities={cities}
            selectCity={selectCity} publication={data?.publication} disableNetwork={!canShop} busy={busy} />}
          {message && <p class="notice" role="status">{t(message)}</p>}
        </div>
        {tab === 'accueil' && <aside class="desktop-basket panel" aria-label={t('basketSummary')}>
          <span class="option-icon"><Icon name="basket" /></span>
          <h2>{t('myBasket')}</h2>
          {basket && footer ? <>
            <ul>{basket.lines.slice(0, 4).map(line => <li key={line.id}>{localizedName(locale, line, 'product')}</li>)}</ul>
            {basket.lines.length > 4 && <p>{productCount(locale, basket.lines.length - 4, true)}</p>}
            {online ? <div class="total" aria-live="polite">
              <span>{footer.complete ? t('estimated') : t('subtotal')}</span><strong><bdi>{money(footer.subtotal, locale)}</bdi></strong>
            </div> : <p class="notice">{t('pricesPaused')}</p>}
            <a class="basket-preview-link" href="#panier">{t('viewBasket')} <Icon name="arrow" /></a>
          </> : <p>{t('basketPrompt')}</p>}
        </aside>}
      </main>
      <footer>
        {tab === 'accueil' && basket && footer && <div class="basket-bar" aria-live="polite">
          {online ? <div><small>{footer.complete ? t('estimated') : t('subtotal')}</small><strong><bdi>{money(footer.subtotal, locale)}</bdi></strong></div>
            : <small>{t('pricesPaused')}</small>}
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

// Install the connection fallback only on the built app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('Gofti could not install the connection fallback.', error)
  })
}
