import { afterEach, expect, it, vi } from 'vitest'
import { loadCoverage } from '../src/api'

afterEach(() => vi.unstubAllGlobals())

it('reads available cities and the data source from the API', async () => {
  const cities = [{ id: 9, name: 'Ville test', reference_year: 2022 }]
  const request = vi.fn((path: string) => Promise.resolve(Response.json(
    path === '/api/v1/cities' ? cities : { source: 'Prix fictifs' },
  )))
  vi.stubGlobal('fetch', request)
  const signal = new AbortController().signal
  expect(await loadCoverage(signal)).toEqual({ cities, source: 'Prix fictifs' })
  expect(request).toHaveBeenCalledWith('/api/v1/metadata', { signal })
})

it('reports a failed publication request even when the city list succeeds', async () => {
  vi.stubGlobal('fetch', (path: string) => Promise.resolve(
    path === '/api/v1/cities' ? Response.json([]) : new Response(null, { status: 503 }),
  ))
  await expect(loadCoverage(new AbortController().signal)).rejects.toThrow('HTTP 503')
})
