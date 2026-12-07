import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { loadCoverage, type Product } from './api'
import { addProduct, money, snapshotEstimate, summarize } from './basket'
import { BasketView, History } from './BasketView'
import { Catalog } from './Catalog'
import { Icon } from './Icon'
import { emptyHousehold, persistHousehold, restoreHousehold, type Household } from './storage'
import './style.css'

const tabs = [
  { id: 'accueil', name: 'Accueil', icon: 'home' },
  { id: 'panier', name: 'Panier', icon: 'basket' },
  { id: 'historique', name: 'Historique', icon: 'clock' },
  { id: 'plus', name: 'Plus', icon: 'gear' },
] as const

const storageError = 'L’enregistrement sur cet appareil a échoué.'
type Coverage = Awaited<ReturnType<typeof loadCoverage>>
type CoverageState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Coverage }

function readInitialState() {
  try {
    return { household: restoreHousehold(), message: '' }
  } catch {
    return { household: emptyHousehold, message: 'Les données enregistrées ne peuvent pas être chargées.' }
  }
}

function useCoverage() {
  const [state, setState] = useState<CoverageState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    loadCoverage(controller.signal).then(
      data => { if (!controller.signal.aborted) setState({ status: 'ready', data }) },
      () => { if (!controller.signal.aborted) setState({ status: 'error' }) },
    )
    return () => controller.abort()
  }, [attempt])

  return { state, retry: () => setAttempt(attempt + 1) }
}

function currentTab() {
  const hash = location.hash.slice(1)
  return tabs.find(tab => tab.id === hash)?.id ?? 'accueil'
}

function App() {
  const [initial] = useState(readInitialState)
  const [household, setHousehold] = useState(initial.household)
  const [message, setMessage] = useState(initial.message)
  const [tab, setTab] = useState(currentTab)
  const { state: coverage, retry } = useCoverage()

  useEffect(() => {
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

  function updateHousehold(next: Household, saveMessage = '') {
    try {
      persistHousehold(next)
      setHousehold(next)
      setMessage(saveMessage)
    } catch {
      // Keep live basket edits usable when the browser cannot write localStorage.
      if (!saveMessage) setHousehold(next)
      setMessage(storageError)
    }
  }

  function add(product: Product) {
    if (!city || !data) return
    if (basket && (basket.city.reference_year !== product.reference_period || basket.source !== data.source)) {
      setMessage('Les prix ont été mis à jour. Enregistrez votre estimation et retirez les articles pour démarrer un nouveau panier.')
      return
    }
    const activeBasket = basket ?? { city, source: data.source, lines: [] }
    try {
      updateHousehold({ ...household, cityId: city.id, basket: addProduct(activeBasket, product) })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      setMessage('La quantité maximale est atteinte.')
    }
  }

  function setQuantity(id: number, quantity: number) {
    if (!basket) return
    const lines = basket.lines.map(line => line.id === id ? { ...line, quantity } : line)
    updateHousehold({ ...household, basket: { ...basket, lines } })
  }

  function remove(id: number) {
    if (!basket) return
    const lines = basket.lines.filter(line => line.id !== id)
    updateHousehold({ ...household, basket: lines.length ? { ...basket, lines } : null })
  }

  function save() {
    if (!basket?.lines.length) return
    const estimate = snapshotEstimate(basket, new Date().toISOString())
    updateHousehold({ ...household, history: [estimate, ...history] }, 'Estimation enregistrée dans l’historique.')
  }

  const footer = basket ? summarize(basket.lines) : null
  return (
    <div class="app">
      <header class="hero">
        <a class="brand" href="#accueil"><img src="/gofti-logo-gofa.svg" alt="" width="42" height="42" />Gofti</a>
        {tab === 'accueil' && <>
          <h1>Votre panier,<br />sans surprise&nbsp;!</h1>
          <p>Estimez votre budget avant d’acheter.</p>
        </>}
      </header>
      <main>
        {tab === 'accueil' && <>
          {data && <p class="source">{data.source}</p>}
          {coverage.status === 'loading' && <p role="status">Chargement des villes…</p>}
          {coverage.status === 'error' && <><p>Les villes sont indisponibles pour le moment.</p><button onClick={retry}>Réessayer</button></>}
          {data && city && <Catalog key={city.id} city={city} cities={cities} canChangeCity={!basket}
            selectCity={id => updateHousehold({ ...household, cityId: id })} add={add} />}
          {data && !city && <p>{basket ? 'La ville de votre panier est indisponible.' : 'Aucune ville disponible.'}</p>}
        </>}
        {tab === 'panier' && <BasketView basket={basket} update={setQuantity} remove={remove} save={save} />}
        {tab === 'historique' && <History estimates={history} />}
        {tab === 'plus' && <>
          <h1>Plus</h1>
          <section class="panel">
            <h2>À propos de Gofti</h2>
            <p>Gofti estime le coût de vos courses avant d’aller au marché. Les prix sont indicatifs.</p>
            {data && <p>{data.source}</p>}
            <p>Votre panier et vos estimations sont enregistrés dans ce navigateur.</p>
            <a class="text-link" href="/images/credits.txt">Crédits photographiques</a>
          </section>
        </>}
        {message && <p class="notice" role="status">{message}</p>}
      </main>
      <footer>
        {tab === 'accueil' && basket && footer && <div class="basket-bar" aria-live="polite">
          <div><small>{footer.complete ? 'Total estimé' : 'Sous-total connu'}</small><strong>{money(footer.subtotal)}</strong></div>
          <a href="#panier">Voir mon panier <Icon name="arrow" /></a>
        </div>}
        <nav aria-label="Navigation principale">
          {tabs.map(item => <a key={item.id} href={'#' + item.id} aria-current={tab === item.id ? 'page' : undefined}>
            <Icon name={item.icon} /><span>{item.name}</span>
          </a>)}
        </nav>
      </footer>
    </div>
  )
}

render(<App />, document.getElementById('app')!)
