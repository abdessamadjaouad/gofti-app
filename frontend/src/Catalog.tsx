import { useEffect, useState } from 'preact/hooks'
import { catalogPageSize, searchProducts, type Category, type Product } from './api'
import { displayUnit, lineCents, money, quantityText } from './basket'
import { Icon } from './Icon'
import { ProductPhoto } from './ProductPhoto'

interface Props {
  cityId: number
  categories: Category[]
  busy: boolean
  add: (product: Product) => void
}

interface CatalogResult {
  key: string
  items: Product[]
  hasMore: boolean
  settledPage: number
  settledAttempt: number
  failed: boolean
}

// Keep search state here because only the catalog uses it. Wait briefly after typing,
// and cancel obsolete requests so older results cannot replace newer ones.
export function Catalog({ cityId, categories, busy, add }: Props) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const searchKey = JSON.stringify([cityId, query, category])
  const [result, setResult] = useState<CatalogResult>()
  useEffect(() => {
    const controller = new AbortController()
    // Keep the loaded rows while fetching or retrying the next batch. The
    // lookahead item tells us there's another batch, so don't display it yet.
    const timer = setTimeout(() => {
      searchProducts(cityId, query, category, page, controller.signal).then(
        batch => {
          if (controller.signal.aborted) return
          setResult(previous => {
            const earlier = page > 0 && previous?.key === searchKey ? previous.items : []
            const visibleIds = new Set(earlier.map(product => product.id))
            const newItems = batch.slice(0, catalogPageSize).filter(product => !visibleIds.has(product.id))
            return {
              key: searchKey, items: [...earlier, ...newItems],
              hasMore: batch.length > catalogPageSize, settledPage: page, settledAttempt: attempt, failed: false,
            }
          })
        },
        () => {
          if (controller.signal.aborted) return
          setResult(previous => ({
            key: searchKey, items: page > 0 && previous?.key === searchKey ? previous.items : [],
            hasMore: false, settledPage: page, settledAttempt: attempt, failed: true,
          }))
        },
      )
    }, page === 0 && query ? 250 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [cityId, query, category, page, searchKey, attempt])
  // Hide old results as soon as filters change, before the new request returns.
  const current = result?.key === searchKey ? result : undefined
  const loading = current?.settledPage !== page || current?.settledAttempt !== attempt

  // Reset the batch offset whenever the shopper starts a different search.
  function resetPages() {
    setPage(0)
    setResult(undefined)
  }

  return <>
    <div class="catalog-filters">
      <label class="search"><Icon name="search" /><input type="search" aria-label="Rechercher un produit"
        placeholder="Rechercher un produit…" value={query} maxLength={200}
        onInput={e => { resetPages(); setQuery(e.currentTarget.value) }} /></label>
      <label class="field">
        <span>Catégorie</span>
        <select value={category} onChange={e => { resetPages(); setCategory(e.currentTarget.value) }}>
          <option value="">Toutes les catégories</option>
          {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
    </div>
    <h2>Produits</h2>
    {current?.items.length ? <ul class="products">{current.items.map(product => {
          const quantity = product.reference_quantity
          const price = quantity === null ? null : lineCents({ ...product, quantity })
          return <li key={product.id} class="product">
            <ProductPhoto name={product.name} url={product.image_url} />
            <div class="product-copy"><small>{product.category}</small><strong>{product.name}</strong>
              {price === null || quantity === null ? <span class="missing">Prix indisponible</span> :
                <span class="price">{money(price)} <small>/ {quantityText(quantity, product.unit)} {displayUnit(product.unit)}</small></span>}
            </div>
            <button class="add" disabled={busy} aria-label={'Ajouter ' + product.name} onClick={() => add(product)}><Icon name="plus" /></button>
          </li>
    })}</ul> : null}
    <div class="catalog-more">
      <div role="status">
        {loading ? (page > 0 ? 'Chargement de la suite…' : 'Chargement des produits…')
          : current?.failed ? (page > 0 ? 'Impossible de charger la suite du catalogue.' : 'Le catalogue est indisponible.')
          : !current?.items.length ? 'Aucun produit trouvé.'
          : page > 0 ? current.items.length + ' produits affichés' : ''}
      </div>
      {!loading && current?.failed && <button class="secondary" onClick={() => setAttempt(attempt + 1)}>Réessayer</button>}
      {current?.hasMore && <button class="secondary" disabled={loading} onClick={() => setPage(page + 1)}>
        Voir plus <Icon name="plus" />
      </button>}
    </div>
  </>
}
