import type { City, Product } from './api'
import { translate, type Locale, type Message } from './locale'

export type Unit = 'g' | 'ml' | 'piece'
export type BasketLine = Pick<Product, 'id' | 'name' | 'name_ar' | 'unit' | 'reference_quantity' | 'price_milli_mad' | 'reference_period'> & {
  quantity: number
  // Optional because baskets saved before photos were added still need to open.
  image_url?: Product['image_url']
}
export interface Basket { city: City; source: string; source_ar?: string | null; lines: BasketLine[]; datasetVersion?: string }
export interface Estimate { savedAt: string; basket: Basket; subtotalCents: string; complete: boolean }

// Keep storage units stable while showing familiar shopping units in the UI. Grams
// display as kilos and millilitres as litres.
const unitLabels = { g: 'unitKg', ml: 'unitL', piece: 'unitPiece' } satisfies Record<Unit, Message>

export function displayUnit(unit: Unit, locale: Locale = 'fr') {
  return translate(locale, unitLabels[unit])
}

// Convert an integer base quantity to display text. Use BigInt so the whole part and
// remainder stay exact even for large quantities.
export function quantityText(quantity: number, unit: Unit) {
  const amount = BigInt(quantity)
  if (unit === 'piece') return amount.toString()
  const fraction = String(amount % 1000n).padStart(3, '0').replace(/0+$/, '')
  return String(amount / 1000n) + (fraction ? ',' + fraction : '')
}

// Accept a comma or point for weight and volume, then store an integer number of grams
// or millilitres. Reject decimal pieces and values outside safe integer precision.
export function parseQuantity(text: string, unit: Unit): number | null {
  const normalized = text.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace('٫', '.')
  const parts = /^(\d{1,16})(?:[,.](\d{1,3}))?$/.exec(normalized)
  if (!parts || (unit === 'piece' && parts[2])) return null
  const digits = unit === 'piece' ? parts[1] : parts[1] + (parts[2] ?? '').padEnd(3, '0')
  const value = Number(digits)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

// Calculate the line in centimes using integer arithmetic. Multiply the reference price
// by the requested quantity and divide by the reference quantity. Return null when the
// price is unavailable.
export function lineCents(line: BasketLine): bigint | null {
  if (line.price_milli_mad === null || line.reference_quantity === null) return null
  // Demo policy: round each exact line to the nearest centime, halves upwards.
  const numerator = BigInt(line.price_milli_mad) * BigInt(line.quantity)
  // The price uses thousandths of a dirham. Divide by 10 to convert to centimes.
  const denominator = 10n * BigInt(line.reference_quantity)
  // With positive quantities and nonnegative prices, adding one half before truncating rounds ties up.
  return (2n * numerator + denominator) / (2n * denominator)
}

// Sum the known line amounts and track missing prices separately. The UI uses complete
// to decide whether that sum can be called a total.
export function summarize(lines: BasketLine[]) {
  let subtotal = 0n
  let complete = true
  for (const line of lines) {
    const amount = lineCents(line)
    if (amount === null) complete = false
    else subtotal += amount
  }
  return { subtotal, complete }
}

// Keep the requested quantities when changing cities or reusing an estimate.
// If an ID disappeared or its unit changed, its old quantity has no safe new price.
export function repriceBasket(previous: Basket, city: City, source: string, datasetVersion: string, products: Product[], sourceAr?: string | null): Basket {
  const byId = new Map(products.map(product => [product.id, product]))
  const lines = previous.lines.map(line => {
    const product = byId.get(line.id)
    if (!product || product.unit !== line.unit) {
      return { ...line, price_milli_mad: null, reference_quantity: null, reference_period: city.reference_year }
    }
    return {
      ...line, name: product.name, name_ar: product.name_ar ?? line.name_ar, image_url: product.image_url,
      reference_quantity: product.reference_quantity, price_milli_mad: product.price_milli_mad,
      reference_period: product.reference_period,
    }
  })
  return { city, source, ...(sourceAr ? { source_ar: sourceAr } : {}), datasetVersion, lines }
}

const integerFormat = new Intl.NumberFormat('fr-FR')
const arabicCurrency = new Intl.NumberFormat('ar-MA-u-nu-latn', { style: 'currency', currency: 'MAD' })
// Format centimes as MAD with two digits after the comma. Splitting whole and
// fractional parts keeps the formatter from having to round again.
export function money(cents: bigint, locale: Locale = 'fr') {
  const fraction = String(cents % 100n).padStart(2, '0')
  if (locale === 'fr') return integerFormat.format(cents / 100n) + ',' + fraction + ' MAD'
  return arabicCurrency.formatToParts(cents / 100n)
    .map(part => part.type === 'fraction' ? fraction : part.value).join('')
}

// One tap adds a reference quantity. Match lines by product ID and keep their existing
// price. For a product without a reference quantity, use one piece, kilo or litre.
export function addProduct(basket: Basket, product: Product): Basket {
  const step = product.reference_quantity ?? (product.unit === 'piece' ? 1 : 1000)
  const existing = basket.lines.find(line => line.id === product.id)
  if (existing) {
    const quantity = existing.quantity + step
    if (!Number.isSafeInteger(quantity)) throw new RangeError('Quantity exceeds safe integer precision')
    return {
      ...basket,
      lines: basket.lines.map(line => line.id === product.id
        ? { ...line, quantity, ...(product.name_ar ? { name_ar: product.name_ar } : {}), image_url: product.image_url ?? line.image_url }
        : line),
    }
  }
  const { id, name, name_ar, unit, reference_quantity, reference_period, price_milli_mad, image_url } = product
  return {
    ...basket,
    lines: [...basket.lines, { id, name, ...(name_ar ? { name_ar } : {}), unit, reference_quantity, reference_period, price_milli_mad, image_url, quantity: step }],
  }
}

// Save a copy of the basket so history can stand on its own. Store the total as a
// string because JSON cannot encode a BigInt directly.
export function snapshotEstimate(basket: Basket, savedAt: string): Estimate {
  const { subtotal, complete } = summarize(basket.lines)
  return { savedAt, basket: structuredClone(basket), subtotalCents: String(subtotal), complete }
}
