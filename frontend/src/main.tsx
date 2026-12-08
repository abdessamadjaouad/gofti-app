import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { loadCoverage, lookupProducts, type Product } from './api'
import { addProduct, money, repriceBasket, snapshotEstimate, summarize, type Basket, type Estimate } from './basket'
import { BasketView } from './BasketView'
import { Catalog } from './Catalog'
import { CityPicker } from './CityPicker'
import { HistoryView } from './HistoryView'
import { Icon } from './Icon'
import { SettingsView } from './SettingsView'
import { emptyHousehold, persistHousehold, restoreHousehold, type Household } from './storage'
import './style.css'

const tabs = [
  { id: 'accueil', name: 'Accueil', icon: 'home' },
  { id: 'panier', name: 'Panier', icon: 'basket' },
  { id: 'historique', name: 'Historique', icon: 'clock' },
  { id: 'plus', name: 'Plus', icon: 'gear' },
] as const

// Both layouts share these links and the same active tab. CSS shows the copy
// that belongs to the current viewport.
function AppNavigation({ tab, className }: { tab: typeof tabs[number]['id']; className: string }) {
  return <nav class={className} aria-label="Navigation principale">
    {tabs.map(item => <a key={item.id} href={'#' + item.id} aria-current={tab === item.id ? 'page' : undefined}>
      <Icon name={item.icon} /><span>{item.name}</span>
    </a>)}
  </nav>
}

const storageError = 'L’enregistrement sur cet appareil a échoué.'
type Coverage = Awaited<ReturnType<typeof loadCoverage>>
type CoverageState = { status: 'loading' }
  | { status: 'error'; connectionLost: boolean }
  | { status: 'ready'; data: Coverage }

// Read saved data once at startup. If the browser blocks access or the saved JSON is
// broken, show a message and start with an empty basket.
function readInitialState() {
  try {
    return { household: restoreHousehold(), message: '' }
  } catch {
    return { household: emptyHousehold, message: 'Les données enregistrées ne peuvent pas être chargées.' }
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
  function updateHistory(next: Estimate[], successMessage: string): boolean {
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
        previous, lookup.city, lookup.publication.source, lookup.publication.dataset_version, lookup.products,
      )
      updateHousehold({ ...household, cityId: lookup.city.id, basket: refreshed })
      if (lookup.publication.dataset_version !== data?.publication.dataset_version) retry()
      if (fromHistory) location.hash = 'panier'
    } catch {
      if (!request.signal.aborted) {
        setMessage('Impossible d’actualiser les prix. Le panier et la ville sont inchangés. Réessayez.')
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
  function reuseEstimate(estimate: Estimate) {
    if (priceRequest.current || !online) return
    const target = city ?? cities.find(item => item.id === estimate.basket.city.id) ?? cities[0]
    if (!target) {
      setMessage('Aucune ville disponible pour actualiser ce panier.')
      return
    }
    if (basket && !window.confirm('Remplacer le panier actuel par cette liste ?')) return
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
      setMessage('Les prix ont été mis à jour. Actualisez les prix dans votre panier avant d’ajouter des produits.')
      return
    }
    const activeBasket = basket ?? { city, source, datasetVersion, lines: [] }
    try {
      updateHousehold({ ...household, cityId: city.id, basket: addProduct(activeBasket, product) })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      setMessage('La quantité maximale est atteinte.')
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
  function clearBasket() {
    if (!priceRequest.current && window.confirm('Vider le panier actuel ?')) {
      updateHousehold({ ...household, basket: null })
    }
  }

  // Copy the basket through snapshotEstimate() in basket.ts before adding it to
  // history. Future edits belong to the active basket.
  function save() {
    if (!basket?.lines.length || priceRequest.current) return
    const estimate = snapshotEstimate(basket, new Date().toISOString())
    updateHistory([estimate, ...history], 'Estimation enregistrée dans l’historique.')
  }

  // Remove the selected record only. Two estimates can share the same timestamp.
  function deleteEstimate(estimate: Estimate): boolean {
    if (priceRequest.current || !window.confirm('Supprimer cette estimation de l’historique ?')) return false
    return updateHistory(history.filter(item => item !== estimate), 'Estimation supprimée.')
  }

  // Users can remove local history without losing their active shopping basket.
  function clearHistory() {
    if (!priceRequest.current && window.confirm('Effacer toutes les estimations enregistrées ?')) {
      updateHistory([], 'Historique effacé.')
    }
  }

  // Store the appearance alongside the basket so it follows the same local
  // persistence rules and defaults to the device setting for older records.
  function changeTheme(next: Household['theme']) {
    if (!priceRequest.current) updateHousehold({ ...household, theme: next })
  }

  const footer = basket ? summarize(basket.lines) : null
  return (
    <div class="app">
      <header class="hero">
        <div class="app-header">
          <a class="brand" href="#accueil">
            <img src={dark ? '/gofti-logo-dark.svg' : '/gofti-logo.svg'} alt="Gofti — Accueil" width="170" height="51" />
          </a>
          <AppNavigation tab={tab} className="desktop-nav" />
          <a class="app-site-link" href="/">Découvrir Gofti <Icon name="arrow" /></a>
        </div>
        {tab === 'accueil' && <>
          <div class="app-intro">
            <h1>Préparez vos courses</h1>
            <p>Estimez votre budget avant d’aller au marché.</p>
          </div>
        </>}
      </header>
      <main class={tab === 'accueil' ? 'catalog-layout' : 'app-content'}>
        <div class="app-view">
          {!online && <p class="notice" role="status">Hors connexion. Le panier et l’historique restent disponibles.</p>}
          {busy && <p class="notice" role="status">Actualisation des prix…</p>}
          {tab === 'accueil' && <>
            {data && <p class="source">{data.publication.source}{city ? ' · Référence ' + city.reference_year : ''}</p>}
            {online && coverage.status === 'loading' && <p role="status">Chargement des villes…</p>}
            {online && coverage.status === 'error' && <><p>Les villes sont indisponibles pour le moment.</p><button onClick={retry}>Réessayer</button></>}
            {cities.length > 0 && <CityPicker city={city} cities={cities} disabled={busy || !online} onChange={selectCity} />}
            {online && data && city && <Catalog key={city.id} cityId={city.id} categories={data.categories} busy={busy} add={add} />}
            {!online && <>
              <p>Reconnectez-vous pour rechercher un produit ou changer de ville.</p>
              {deviceOnline && <button onClick={retry}>Vérifier la connexion</button>}
            </>}
            {online && data && !city && <p>{cities.length ? 'Choisissez une ville pour consulter les prix.' : 'Aucune ville disponible.'}</p>}
          </>}
          {tab === 'panier' && <BasketView basket={basket} update={setQuantity} remove={remove} clear={clearBasket} save={save}
            busy={busy} refresh={online && basket && city ? () => void refreshPrices(basket, city.id, false) : undefined} />}
          {tab === 'historique' && <HistoryView estimates={history} remove={deleteEstimate} reuse={reuseEstimate} busy={busy} online={online} />}
          {tab === 'plus' && <SettingsView theme={theme} setTheme={changeTheme} city={city} cities={cities}
            selectCity={selectCity} publication={data?.publication} disableNetwork={busy || !online}
            busy={busy} clearHistory={history.length ? clearHistory : undefined} />}
          {message && <p class="notice" role="status">{message}</p>}
        </div>
        {tab === 'accueil' && <aside class="desktop-basket panel" aria-label="Résumé du panier">
          <span class="option-icon"><Icon name="basket" /></span>
          <h2>Mon panier</h2>
          {basket && footer ? <>
            <ul>{basket.lines.slice(0, 4).map(line => <li key={line.id}>{line.name}</li>)}</ul>
            {basket.lines.length > 4 && <p>{basket.lines.length === 5 ? '1 autre produit' : (basket.lines.length - 4) + ' autres produits'}</p>}
            <div class="total" aria-live="polite">
              <span>{footer.complete ? 'Total estimé' : 'Sous-total connu'}</span><strong>{money(footer.subtotal)}</strong>
            </div>
            <a class="basket-preview-link" href="#panier">Voir mon panier <Icon name="arrow" /></a>
          </> : <p>Ajoutez vos produits pour voir le total estimé.</p>}
        </aside>}
      </main>
      <footer>
        {tab === 'accueil' && basket && footer && <div class="basket-bar" aria-live="polite">
          <div><small>{footer.complete ? 'Total estimé' : 'Sous-total connu'}</small><strong>{money(footer.subtotal)}</strong></div>
          <a href="#panier">Voir mon panier <Icon name="arrow" /></a>
        </div>}
        <AppNavigation tab={tab} className="mobile-nav" />
      </footer>
    </div>
  )
}

render(<App />, document.getElementById('app')!)

// Cache only production assets so an old development bundle never hides edits.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('Gofti could not prepare offline access.', error)
  })
}
