import { afterEach, expect, it, vi } from 'vitest'
import { classifyFailure, loadCoverage, lookupProducts } from '../src/api'

afterEach(() => vi.useRealTimers())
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
  expect(request).toHaveBeenCalledWith('/api/v1/metadata', {
    signal: expect.any(AbortSignal), cache: 'no-store',
  })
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

it('bounds startup coverage with a timeout and aborts its request', async () => {
  vi.useFakeTimers()
  let aborted = false
  vi.stubGlobal('fetch', (_path: string, init: RequestInit) => new Promise(() => {
    init.signal?.addEventListener('abort', () => { aborted = true })
  }))
  const pending = loadCoverage(new AbortController().signal, 5000)
  const assertion = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' })
  await vi.advanceTimersByTimeAsync(5000)
  await assertion
  expect(aborted).toBe(true)
})

it('bounds lookup recovery with a timeout and propagates caller cancellation', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  const controller = new AbortController()
  const pending = lookupProducts(9, [1], controller.signal, 5000)
  const assertion = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' })
  await vi.advanceTimersByTimeAsync(5000)
  await assertion

  const cancelled = lookupProducts(9, [1], controller.signal, 5000)
  controller.abort()
  await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' })
})

it('classifies network failures separately from service failures', () => {
  expect(classifyFailure(new TypeError('Failed to fetch'))).toBe('offline')
  expect(classifyFailure(new Error('HTTP 503'))).toBe('service')
  expect(classifyFailure(new DOMException('Request timed out', 'TimeoutError'))).toBe('service')
})
