import { expect, it } from 'vitest'
import type { Basket } from '../src/basket'
import { basketShareText } from '../src/share'

// These fictional prices make the shared half-kilo total easy to check by hand.
const basket: Basket = {
  city: { id: 1, name: 'Casablanca', name_ar: 'الدار البيضاء', reference_year: 2024 },
  source: 'Prix fictifs',
  source_ar: 'أسعار افتراضية',
  lines: [{
    id: 1, name: 'Carottes', name_ar: 'الجزر', unit: 'g', quantity: 500,
    reference_quantity: 1000, price_milli_mad: 12000, reference_period: 2024,
  }],
}

it('EF-12 includes the city, reference and estimated amount in shared basket text', () => {
  const text = basketShareText(basket, 'fr')
  expect(text).toContain('Casablanca')
  expect(text).toContain('Référence 2024')
  expect(text).toContain('Prix fictifs')
  expect(text).toMatch(/Carottes.*0,5 kg.*6,00\sMAD/)
  expect(text).toMatch(/Total estimé.*6,00\sMAD/)
})

it('EF-12 labels missing prices and the known subtotal in Arabic', () => {
  const missing = { ...basket.lines[0], id: 2, name: 'Tomates', name_ar: 'الطماطم', price_milli_mad: null }
  const text = basketShareText({ ...basket, lines: [...basket.lines, missing] }, 'ar')
  expect(text).toContain('الدار البيضاء')
  expect(text).toContain('أسعار افتراضية')
  expect(text).toMatch(/الطماطم.*السعر غير متاح/)
  expect(text).toMatch(/مجموع الأسعار المتاحة.*6,00/)
  expect(text).toContain('التقدير غير مكتمل')
  expect(text).not.toContain('المجموع التقديري')
})
