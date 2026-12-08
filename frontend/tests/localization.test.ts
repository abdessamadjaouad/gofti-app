import { describe, expect, it } from 'vitest'
import fr from '../src/locales/fr.json'
import ar from '../src/locales/ar.json'
import siteFr from '../templates/fr.json'
import siteAr from '../templates/ar.json'
import { displayDate, localizedName, productCount } from '../src/locale'
import { money, parseQuantity } from '../src/basket'

// The same placeholders can move within a sentence, but none can disappear.
function placeholders(message: string) {
  return [...message.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
}

describe('French and Arabic copy', () => {
  it.each([[fr, ar], [siteFr, siteAr]])('has the same keys and placeholders in both languages', (original, translated) => {
    const french: Record<string, string> = original
    const arabic: Record<string, string> = translated
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(french).sort())
    for (const key of Object.keys(french)) {
      expect(arabic[key], key).toMatch(/\p{Script=Arabic}/u)
      expect(placeholders(arabic[key]), key).toEqual(placeholders(french[key]))
    }
  })

  it('uses different count labels and formats Moroccan dates', () => {
    expect([0, 1, 2, 3, 11, 100, 1.5].map(count => productCount('ar', count))).toEqual([
      'عدد المنتجات: 0', 'منتج واحد', 'منتجان', 'عدد المنتجات: 3',
      'عدد المنتجات: 11', 'عدد المنتجات: 100', 'عدد المنتجات: 1.5',
    ])
    expect(displayDate('ar', '2026-12-08', true)).toContain('دجنبر')
    expect(productCount('fr', 1)).toBe('1 produit')
  })

  it('keeps precise amounts and accepts Arabic digit inputs', () => {
    expect(money(1201n, 'ar')).toContain('12,01')
    expect(money(1201n, 'fr')).toBe('12,01 MAD')
    expect(parseQuantity('٠٫٥', 'g')).toBe(500)
    expect(parseQuantity('۰٫۵', 'ml')).toBe(500)
    expect(parseQuantity('٢', 'piece')).toBe(2)
    expect(parseQuantity('٢٫٥', 'piece')).toBeNull()
  })

  it('can display known older product names without a network lookup', () => {
    expect(localizedName('ar', { id: 1, name: 'Carottes — Muscates' }, 'product')).toBe('الجزر — موسكا')
    expect(localizedName('ar', { id: 1, name: 'Autre produit' }, 'product')).toBe('الاسم غير متاح')
    expect(localizedName('fr', { id: 1, name: 'Carottes — Muscates', name_ar: 'الجزر — موسكا' }, 'product')).toBe('Carottes — Muscates')
  })
})
