import { useEffect, useState } from 'preact/hooks'
import { catalogPageSize, searchProducts, type Category, type Product } from './api'
import { displayUnit, lineCents, money, quantityText } from './basket'
import { ChoicePicker } from './ChoicePicker'
import { Icon } from './Icon'
import { ProductPhoto } from './ProductPhoto'
import { localizedName, useCopy } from './locale'

interface Props {
  cityId: number
  datasetVersion: string
  categories: Category[]
  busy: boolean
  add: (product: Product) => void
  onPublicationChange: () => void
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
export function Catalog({ cityId, datasetVersion, categories, busy, add, onPublicationChange }: Props) {
  const { locale, t } = useCopy()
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
        ({ version, products: batch }) => {
          if (controller.signal.aborted) return
          // A new version invalidates all earlier pages and the basket's price inputs.
          if (version !== datasetVersion) {
            onPublicationChange()
            return
          }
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
  }, [cityId, query, category, page, searchKey, attempt, datasetVersion, onPublicationChange])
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
      <label class="search"><Icon name="search" /><input type="search" dir="auto" aria-label={t('search')}
        placeholder={t('searchHint')} value={query} maxLength={200}
        onInput={e => { resetPages(); setQuery(e.currentTarget.value) }} /></label>
      <ChoicePicker label={t('category')} title={t('chooseCategory')} icon="filter" chevron="chevron-down"
        value={category} disabled={categories.length === 0}
        options={[
          { value: '', label: t('allCategories') },
          ...categories.map(item => ({ value: String(item.id), label: localizedName(locale, item) })),
        ]}
        onChange={value => { resetPages(); setCategory(value) }} />
    </div>
    <h2>{t('products')}</h2>
    {current?.items.length ? <ul class="products">{current.items.map(product => {
          const quantity = product.reference_quantity
          const price = quantity === null ? null : lineCents({ ...product, quantity })
          const name = localizedName(locale, product, 'product')
          return <li key={product.id} class="product">
            <ProductPhoto name={name} url={product.image_url} />
            <div class="product-copy"><small>{localizedName(locale, { name: product.category, name_ar: product.category_ar })}</small><strong>{name}</strong>
              {price === null || quantity === null ? <span class="missing">{t('missingPrice')}</span> :
                <span class="price"><bdi>{money(price, locale)}</bdi> <small>/ <bdi>{quantityText(quantity, product.unit)} {displayUnit(product.unit, locale)}</bdi></small></span>}
            </div>
            <button class="add" disabled={busy} aria-label={t('addProduct', { product: name })} onClick={() => add(product)}><Icon name="plus" /></button>
          </li>
    })}</ul> : null}
    <div class="catalog-more">
      <div role="status">
        {loading ? (page > 0 ? t('loadingMore') : t('loadingProducts'))
          : current?.failed ? (page > 0 ? t('pageError') : t('catalogueError'))
          : !current?.items.length ? t('noProducts')
          : page > 0 ? t('results', { count: current.items.length }) : ''}
      </div>
      {!loading && current?.failed && <button class="secondary" onClick={() => setAttempt(attempt + 1)}>{t('retry')}</button>}
      {current?.hasMore && <button class="secondary" disabled={loading} onClick={() => setPage(page + 1)}>
        {t('more')} <Icon name="plus" />
      </button>}
    </div>
  </>
}
