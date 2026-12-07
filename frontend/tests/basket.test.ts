import { describe, expect, it } from 'vitest'
import type { Product } from '../src/api'
import { addProduct, lineCents, money, parseQuantity, quantityText, repriceBasket, snapshotEstimate, summarize, type Basket } from '../src/basket'

const carrots: Product = {
  id: 1, name: 'Carottes', slug: 'carottes-demo', category: 'Légumes', unit: 'g',
  reference_quantity: 1000, price_milli_mad: 12000, currency: 'MAD', reference_period: 2024,
  image_url: '/images/carottes-demo.webp',
}
const basket: Basket = { city: { id: 1, name: 'Casablanca', reference_year: 2024 }, source: 'Prix fictifs', lines: [] }

describe('RM-01 quantity entry', () => {
  it.each([['0,5', 500], ['1.025', 1025], ['3', 3000], ['0,001', 1]])('converts %s kg to %d g', (input, grams) => {
    expect(parseQuantity(input, 'g')).toBe(grams)
    expect(parseQuantity(quantityText(grams, 'g'), 'g')).toBe(grams)
  })
  it.each(['0', '-1', '', '0.0001', '1e3', '9007199254740992'])('rejects %j for weight', input => {
    expect(parseQuantity(input, 'g')).toBeNull()
  })
  it('accepts whole pieces only', () => {
    expect(parseQuantity('2', 'piece')).toBe(2)
    expect(parseQuantity('0,5', 'piece')).toBeNull()
  })
})

it('RM-02 calculates and formats the half-kilo demo', () => {
  const line = { ...carrots, quantity: 500 }
  expect(lineCents(line)).toBe(600n)
  expect(money(600n)).toBe('6,00 MAD')
})

it('RM-03 rounds exact fractional centimes according to the demo policy', () => {
  expect(lineCents({ ...carrots, price_milli_mad: 1625, reference_quantity: 1, quantity: 1 })).toBe(163n)
  expect(lineCents({ ...carrots, price_milli_mad: 1625, reference_quantity: 1, quantity: 2 })).toBe(325n)
})

it('EF-04 adds another reference quantity to an existing line', () => {
  const once = addProduct(basket, carrots)
  const twice = addProduct(once, carrots)
  expect(twice.lines.map(line => line.quantity)).toEqual([2000])
  expect(once.lines[0].quantity).toBe(1000)
})

it('RM-05 distinguishes a genuine zero from a missing price', () => {
  const known = { ...carrots, quantity: 500 }
  const free = { ...known, price_milli_mad: 0 }
  expect(summarize([free])).toEqual({ complete: true, subtotal: 0n })
  expect(summarize([known, { ...known, price_milli_mad: null }])).toEqual({ complete: false, subtotal: 600n })
})

it('RM-07 saves the original price, quantity, total and photo', () => {
  const active = addProduct(basket, carrots)
  const estimate = snapshotEstimate(active, '2026-12-07T10:00:00Z')
  active.lines[0].price_milli_mad = 14000
  active.lines[0].quantity = 500
  active.lines[0].image_url = null
  expect(estimate.basket.lines[0]).toMatchObject({
    price_milli_mad: 12000,
    quantity: 1000,
    image_url: '/images/carottes-demo.webp',
  })
  expect(estimate.subtotalCents).toBe('1200')
})

it('RM-06 keeps quantities and distinguishes missing prices and changed units', () => {
  const active = addProduct(addProduct(addProduct(basket, carrots), { ...carrots, id: 2 }), { ...carrots, id: 3 })
  const rabat = { id: 2, name: 'Rabat', reference_year: 2025 }
  const result = repriceBasket(active, rabat, 'Prix fictifs', 'new', [
    { ...carrots, price_milli_mad: 15000, reference_period: 2025 },
    { ...carrots, id: 2, unit: 'piece', reference_period: 2025 },
  ])
  expect(result.city).toEqual(rabat)
  expect(result.lines.map(line => line.quantity)).toEqual([1000, 1000, 1000])
  expect(result.lines.map(line => line.price_milli_mad)).toEqual([15000, null, null])
  expect(active.lines[0].price_milli_mad).toBe(12000)
})
