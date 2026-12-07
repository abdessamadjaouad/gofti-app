import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { emptyHousehold, persistHousehold, restoreHousehold, type Household } from '../src/storage'

let stored: string | null
beforeEach(() => {
  stored = null
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key: string, value: string) => { stored = value },
  })
})
afterEach(() => vi.unstubAllGlobals())

it.each([undefined, null, '/images/carottes-demo.webp'])('EF-04 and EF-07 restore baskets with photo value %s', imageUrl => {
  const basket = {
    city: { id: 1, name: 'Casablanca', reference_year: 2024 },
    source: 'Prix fictifs',
    lines: [{ id: 1, name: 'Carottes', unit: 'g' as const, quantity: 500, reference_quantity: 1000,
      price_milli_mad: 12000, reference_period: 2024,
      ...(imageUrl !== undefined ? { image_url: imageUrl } : {}) }],
  }
  const household: Household = {
    ...emptyHousehold, cityId: 1, basket,
    history: [{ savedAt: '2026-12-07T10:00:00Z', basket, subtotalCents: '600', complete: true }],
  }
  expect(restoreHousehold()).toEqual(emptyHousehold)
  persistHousehold(household)
  expect(restoreHousehold()).toEqual(household)
})

it.each(['broken JSON', '{"version":2}', '{"version":1,"cityId":1,"basket":{},"history":[]}'])(
  'rejects a malformed or unsupported saved record', value => {
    stored = value
    expect(restoreHousehold).toThrow()
  },
)
