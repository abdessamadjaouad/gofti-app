export interface City {
  id: number
  name: string
  reference_year: number
}

export interface Product {
  id: number
  name: string
  slug: string
  category: string
  unit: 'g' | 'ml' | 'piece'
  reference_quantity: number | null
  price_milli_mad: number | null
  currency: 'MAD'
  reference_period: number
  image_url: string | null
}

export function searchProducts(city: number, query: string, signal: AbortSignal) {
  const params = new URLSearchParams({ city_id: String(city), q: query })
  return getJson<Product[]>('/api/v1/products?' + params, signal)
}

interface Publication {
  source: string
}

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

export async function loadCoverage(signal: AbortSignal) {
  const [cities, publication] = await Promise.all([
    getJson<City[]>('/api/v1/cities', signal),
    getJson<Publication>('/api/v1/metadata', signal),
  ])
  return { cities, source: publication.source }
}
