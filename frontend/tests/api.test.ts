import { afterEach, expect, it, vi } from 'vitest'
import { loadCoverage, lookupProducts } from '../src/api'

afterEach(() => vi.unstubAllGlobals())

it('reads available cities and the data source from the API', async () => {
  const cities = [{ id: 9, name: 'Ville test', reference_year: 2022 }]
  const categories = [{ id: 2, name: 'Légumes' }]
  const publication = { source: 'Prix fictifs', publication_date: '2025-01-01', dataset_version: 'demo-1' }
  const request = vi.fn((path: string) => Promise.resolve(Response.json(
    { '/api/v1/cities': cities, '/api/v1/categories': categories, '/api/v1/metadata': publication }[path],
  )))
  vi.stubGlobal('fetch', request)
  const signal = new AbortController().signal
  expect(await loadCoverage(signal)).toEqual({ cities, categories, publication })
  expect(request).toHaveBeenCalledWith('/api/v1/metadata', { signal })
})

it('reports a failed publication request even when the city list succeeds', async () => {
  vi.stubGlobal('fetch', (path: string) => Promise.resolve(
    path === '/api/v1/metadata' ? new Response(null, { status: 503 }) : Response.json([]),
  ))
  await expect(loadCoverage(new AbortController().signal)).rejects.toThrow('HTTP 503')
})

it('rejects mixed publications when a large basket needs more than one lookup', async () => {
  let revision = 0
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({
    city: { id: 9, name: 'Ville test', reference_year: 2024 },
    products: [],
    publication: { dataset_version: String(++revision) },
  })))
  const ids = Array.from({ length: 101 }, (_, index) => index + 1)
  await expect(lookupProducts(9, ids, new AbortController().signal)).rejects.toThrow('snapshot changed')
})
