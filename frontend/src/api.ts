export interface City {
  id: number
  name: string
  name_ar?: string | null
  reference_year: number
}

export interface Product {
  id: number
  name: string
  name_ar?: string | null
  slug: string
  category: string
  category_ar?: string | null
  unit: 'g' | 'ml' | 'piece'
  reference_quantity: number | null
  price_milli_mad: number | null
  currency: 'MAD'
  reference_period: number
  image_url: string | null
}

export interface Category {
  id: number
  name: string
  name_ar?: string | null
}

export const catalogPageSize = 12

// Encode search terms as URL parameters so spaces and special characters survive the
// trip to FastAPI. Ask for one extra item to tell whether there's another page.
export function searchProducts(city: number, query: string, category: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams({
    city_id: String(city), q: query, limit: String(catalogPageSize + 1),
    offset: String(page * catalogPageSize),
  })
  if (category) params.set('category_id', category)
  return getJson<Product[]>('/api/v1/products?' + params, signal)
}

export interface Publication {
  source: string
  source_ar?: string | null
  publication_date: string
  dataset_version: string
}

interface ProductLookup { city: City; products: Product[]; publication: Publication }

// A basket can span several pages. Request only its product IDs, in bounded batches,
// and keep quantities and saved estimates on the device.
export async function lookupProducts(city: number, ids: number[], signal: AbortSignal): Promise<ProductLookup> {
  let lookup: ProductLookup | undefined
  for (let offset = 0; offset < ids.length; offset += 100) {
    const params = new URLSearchParams({ city_id: String(city) })
    ids.slice(offset, offset + 100).forEach(id => params.append('product_id', String(id)))
    const batch = await getJson<ProductLookup>('/api/v1/products/lookup?' + params, signal)
    if (lookup && (lookup.publication.dataset_version !== batch.publication.dataset_version
      || lookup.city.reference_year !== batch.city.reference_year)) {
      throw new Error('The snapshot changed during lookup')
    }
    if (lookup) lookup.products.push(...batch.products)
    else lookup = batch
  }
  if (!lookup) throw new Error('Product lookup needs at least one ID')
  return lookup
}

// fetch resolves even for an HTTP error. Check the status here so callers can handle
// failures uniformly. The TypeScript type describes the expected JSON shape.
async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

// These independent requests can run together. They feed the catalog and settings.
export async function loadCoverage(signal: AbortSignal) {
  const [cities, categories, publication] = await Promise.all([
    getJson<City[]>('/api/v1/cities', signal),
    getJson<Category[]>('/api/v1/categories', signal),
    getJson<Publication>('/api/v1/metadata', signal),
  ])
  return { cities, categories, publication }
}
