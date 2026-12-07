import { useEffect, useState } from 'preact/hooks'
import { searchProducts, type City, type Product } from './api'
import { displayUnit, lineCents, money, quantityText } from './basket'
import { Icon } from './Icon'

export function ProductPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false)
  return product.image_url && !failed
    ? <img class="thumb" src={product.image_url} width="72" height="72" alt={product.name} loading="lazy" onError={() => setFailed(true)} />
    : <span class="thumb fallback" aria-label="Photo indisponible"><Icon name="basket" /></span>
}

interface Props {
  city: City
  cities: City[]
  canChangeCity: boolean
  selectCity: (id: number) => void
  add: (product: Product) => void
}
export function Catalog({ city, cities, canChangeCity, selectCity, add }: Props) {
  const [query, setQuery] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ items?: Product[]; failed?: boolean }>({})
  useEffect(() => {
    const controller = new AbortController()
    setResult({})
    const timer = setTimeout(() => {
      searchProducts(city.id, query, controller.signal).then(
        items => { if (!controller.signal.aborted) setResult({ items }) },
        () => { if (!controller.signal.aborted) setResult({ failed: true }) },
      )
    }, query ? 250 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [city.id, query, attempt])

  return <>
    <div class="city-field">
      <Icon name="pin" />
      {cities.length === 1 ? <strong>{city.name}</strong> :
        <select aria-label="Ville" value={city.id} disabled={!canChangeCity} onChange={e => selectCity(Number(e.currentTarget.value))}>
          {cities.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
      <small>Référence {city.reference_year}</small>
    </div>
    <label class="search"><Icon name="search" /><input type="search" aria-label="Rechercher un produit"
      placeholder="Rechercher un produit…" value={query} maxLength={200}
      onInput={e => setQuery(e.currentTarget.value)} /></label>
    <h2>Produits</h2>
    <div aria-live="polite">
      {result.failed ? <><p>Le catalogue est indisponible.</p><button onClick={() => setAttempt(attempt + 1)}>Réessayer</button></>
        : !result.items ? <p>Chargement des produits…</p>
        : !result.items.length ? <p>Aucun produit trouvé.</p>
        : <ul class="products">{result.items.map(product => {
          const quantity = product.reference_quantity
          const price = quantity === null ? null : lineCents({ ...product, quantity })
          return <li key={product.id} class="product">
            <ProductPhoto product={product} />
            <div class="product-copy"><small>{product.category}</small><strong>{product.name}</strong>
              {price === null || quantity === null ? <span class="missing">Prix indisponible</span> :
                <span class="price">{money(price)} <small>/ {quantityText(quantity, product.unit)} {displayUnit(product.unit)}</small></span>}
            </div>
            <button class="add" aria-label={'Ajouter ' + product.name} onClick={() => add(product)}><Icon name="plus" /></button>
          </li>
        })}</ul>}
    </div>
  </>
}
