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
const requestTimeoutMs = 10_000

export type ConnectionFailure = 'offline' | 'service'

// Browser fetch rejects with TypeError when it cannot reach the network, even if
// navigator.onLine still says true. HTTP errors, timeouts and bad JSON mean the
// service answered badly or not at all, so they get a distinct message.
export function classifyFailure(error: unknown): ConnectionFailure {
  return error instanceof TypeError ? 'offline' : 'service'
}

// Race the request against a deadline and a caller's abort signal. We reject even
// when a stalled fetch ignores the abort signal, so loading and recovery stay bounded.
function withTimeout<T>(signal: AbortSignal, timeoutMs: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
      return
    }
    const controller = new AbortController()
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    // The same cleanup runs for success, cancellation and a failed request.
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      signal.removeEventListener('abort', handleAbort)
      callback()
    }
    // Cancel the network work when the caller moves on.
    const handleAbort = () => {
      controller.abort()
      finish(() => reject(new DOMException('The operation was aborted.', 'AbortError')))
    }
    timer = setTimeout(() => {
      controller.abort()
      finish(() => reject(new DOMException('Request timed out', 'TimeoutError')))
    }, timeoutMs)
    signal.addEventListener('abort', handleAbort, { once: true })
    run(controller.signal).then(
      value => finish(() => resolve(value)),
      error => finish(() => {
        controller.abort()
        reject(error)
      }),
    )
  })
}

// Encode search terms as URL parameters so spaces and special characters survive the
// trip to FastAPI. Ask for one extra item to tell whether there's another page.
export function searchProducts(city: number, query: string, category: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams({
    city_id: String(city), q: query, limit: String(catalogPageSize + 1),
    offset: String(page * catalogPageSize),
  })
  if (category) params.set('category_id', category)
  return withTimeout(signal, requestTimeoutMs, async boundedSignal => {
    const response = await getResponse('/api/v1/products?' + params, boundedSignal)
    const version = response.headers.get('X-Gofti-Dataset-Version')
    if (!version) throw new Error('Catalog response lacks its snapshot version')
    return { version, products: await response.json() as Product[] }
  })
}

export interface Publication {
  source: string
  source_ar?: string | null
  publication_date: string
  dataset_version: string
}

interface ProductLookup { city: City; products: Product[]; publication: Publication }
interface Coverage { cities: City[]; categories: Category[]; publication: Publication }

// A basket can span several pages. Request only its product IDs, in bounded batches,
// and keep quantities on the device. Every batch must come from one publication
// version and city period so a refresh never mixes prices from two snapshots.
export async function lookupProducts(
  city: number, ids: number[], signal: AbortSignal, timeoutMs = requestTimeoutMs,
): Promise<ProductLookup> {
  return withTimeout(signal, timeoutMs, async (boundedSignal) => {
    let lookup: ProductLookup | undefined
    for (let offset = 0; offset < ids.length; offset += 100) {
      const params = new URLSearchParams({ city_id: String(city) })
      ids.slice(offset, offset + 100).forEach(id => params.append('product_id', String(id)))
      const batch = await getJson<ProductLookup>('/api/v1/products/lookup?' + params, boundedSignal)
      if (lookup && (lookup.publication.dataset_version !== batch.publication.dataset_version
        || lookup.city.reference_year !== batch.city.reference_year)) {
        throw new Error('The snapshot changed during lookup')
      }
      if (lookup) lookup.products.push(...batch.products)
      else lookup = batch
    }
    if (!lookup) throw new Error('Product lookup needs at least one ID')
    return lookup
  })
}

// fetch resolves even for an HTTP error. Check the status before reading a body or header.
async function getResponse(path: string, signal: AbortSignal): Promise<Response> {
  // A retry must reach the current snapshot even if HTTP caching is enabled.
  const response = await fetch(path, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response
}

// Decode a checked response when the caller needs only its JSON body.
async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  return (await getResponse(path, signal)).json()
}

// Read all startup data from the same snapshot and keep a failed retry bounded.
export function loadCoverage(signal: AbortSignal, timeoutMs = requestTimeoutMs) {
  return withTimeout(signal, timeoutMs,
    boundedSignal => getJson<Coverage>('/api/v1/coverage', boundedSignal))
}
