import type { City, Product } from './api'

export type Unit = 'g' | 'ml' | 'piece'
export type BasketLine = Pick<Product, 'id' | 'name' | 'unit' | 'reference_quantity' | 'price_milli_mad' | 'reference_period'> & { quantity: number }
export interface Basket { city: City; source: string; lines: BasketLine[] }
export interface Estimate { savedAt: string; basket: Basket; subtotalCents: string; complete: boolean }

export function displayUnit(unit: Unit) {
  return { g: 'kg', ml: 'L', piece: 'pièce' }[unit]
}

export function quantityText(quantity: number, unit: Unit) {
  const amount = BigInt(quantity)
  if (unit === 'piece') return amount.toString()
  const fraction = String(amount % 1000n).padStart(3, '0').replace(/0+$/, '')
  return String(amount / 1000n) + (fraction ? ',' + fraction : '')
}

export function parseQuantity(text: string, unit: Unit): number | null {
  const parts = /^(\d{1,16})(?:[,.](\d{1,3}))?$/.exec(text.trim())
  if (!parts || (unit === 'piece' && parts[2])) return null
  const digits = unit === 'piece' ? parts[1] : parts[1] + (parts[2] ?? '').padEnd(3, '0')
  const value = Number(digits)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

export function lineCents(line: BasketLine): bigint | null {
  if (line.price_milli_mad === null || line.reference_quantity === null) return null
  // Demo policy: round each exact line to the nearest centime, halves upwards.
  const numerator = BigInt(line.price_milli_mad) * BigInt(line.quantity)
  const denominator = 10n * BigInt(line.reference_quantity)
  return (2n * numerator + denominator) / (2n * denominator)
}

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

const integerFormat = new Intl.NumberFormat('fr-FR')
export function money(cents: bigint) {
  return integerFormat.format(cents / 100n) + ',' + String(cents % 100n).padStart(2, '0') + ' MAD'
}

export function addProduct(basket: Basket, product: Product): Basket {
  const step = product.reference_quantity ?? (product.unit === 'piece' ? 1 : 1000)
  const existing = basket.lines.find(line => line.id === product.id)
  if (existing) {
    const quantity = existing.quantity + step
    if (!Number.isSafeInteger(quantity)) throw new RangeError('Quantity exceeds safe integer precision')
    return { ...basket, lines: basket.lines.map(line => line.id === product.id ? { ...line, quantity } : line) }
  }
  const { id, name, unit, reference_quantity, reference_period, price_milli_mad } = product
  return { ...basket, lines: [...basket.lines, { id, name, unit, reference_quantity, reference_period, price_milli_mad, quantity: step }] }
}

export function snapshotEstimate(basket: Basket, savedAt: string): Estimate {
  const { subtotal, complete } = summarize(basket.lines)
  return { savedAt, basket: structuredClone(basket), subtotalCents: String(subtotal), complete }
}
