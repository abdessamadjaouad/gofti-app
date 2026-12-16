import { displayUnit, lineCents, money, quantityText, summarize, type Basket } from './basket'
import { copy, localizedName, localizedSource, type Locale } from './locale'

// Use the basket's own calculations and labels so a copied estimate tells the same
// story outside Gofti, including the source and any missing prices.
export function basketShareText(basket: Basket, locale: Locale) {
  const { t } = copy(locale)
  const { complete, subtotal } = summarize(basket.lines)
  const text = [
    `${t('myBasket')} · ${localizedName(locale, basket.city, 'city')}`,
    t('reference', { year: basket.city.reference_year }),
    localizedSource(locale, basket.source, basket.source_ar),
    '',
  ]

  for (const line of basket.lines) {
    const name = localizedName(locale, line, 'product')
    const quantity = `${quantityText(line.quantity, line.unit)} ${displayUnit(line.unit, locale)}`
    const amount = lineCents(line)
    const price = amount === null ? t('missingPrice') : money(amount, locale)
    // Isolate quantities so a receiving chat app keeps their digits and units together.
    const shownQuantity = locale === 'ar' ? `\u2068${quantity}\u2069` : quantity
    text.push(`• ${name} · ${shownQuantity} · ${price}`)
  }

  text.push('', `${t(complete ? 'estimated' : 'subtotal')} · ${money(subtotal, locale)}`)
  if (!complete) text.push(t('incomplete'))
  return text.join('\n')
}
