import type { Basket, BasketLine, Estimate } from './basket'

const key = 'gofti.household.v1'
export type Theme = 'system' | 'light' | 'dark'

export interface Household {
  version: 1
  cityId: number | null
  basket: Basket | null
  history: Estimate[]
  theme?: Theme
}
export const emptyHousehold: Household = { version: 1, cityId: null, basket: null, history: [] }

// Check that a parsed value can have fields before reading them. Everything coming from
// browser storage starts as unknown.
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
// Check integers at the storage boundary because quantity and price calculations rely
// on exact integer inputs.
function integer(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
}
// Validate the fields basket.ts needs, including positive quantities and a reference
// quantity for a known price. A null price can still be saved.
function validLine(line: unknown): line is BasketLine {
  return record(line) && integer(line.id, 1) && typeof line.name === 'string'
    && (line.name_ar == null || typeof line.name_ar === 'string')
    && ['g', 'ml', 'piece'].includes(String(line.unit)) && integer(line.quantity, 1)
    && integer(line.reference_period, 1)
    && (line.image_url == null || typeof line.image_url === 'string')
    && (line.reference_quantity === null || integer(line.reference_quantity, 1))
    && (line.price_milli_mad === null || (integer(line.price_milli_mad, 0) && line.reference_quantity !== null))
}
// Validate city, source and every line together. That lets a saved basket display its
// prices and their context without fetching the catalog again.
function validBasket(value: unknown): value is Basket {
  return record(value) && record(value.city) && integer(value.city.id, 1)
    && typeof value.city.name === 'string' && integer(value.city.reference_year, 1)
    && (value.city.name_ar == null || typeof value.city.name_ar === 'string')
    && typeof value.source === 'string'
    && (value.source_ar == null || typeof value.source_ar === 'string')
    && (value.datasetVersion === undefined || typeof value.datasetVersion === 'string')
    && Array.isArray(value.lines) && value.lines.every(validLine)
}
// Check the saved date and decimal string before History formats the date or converts
// the amount to BigInt.
function validEstimate(value: unknown): value is Estimate {
  return record(value) && validBasket(value.basket) && typeof value.savedAt === 'string'
    && Number.isFinite(Date.parse(value.savedAt)) && typeof value.complete === 'boolean'
    && typeof value.subtotalCents === 'string' && /^\d+$/.test(value.subtotalCents)
}
// Check the record version and shape after parsing. The version gives us a place to add
// a migration if storage changes. App handles invalid records.
export function restoreHousehold(): Household {
  const raw = localStorage.getItem(key)
  if (raw === null) return emptyHousehold
  const value: unknown = JSON.parse(raw)
  if (record(value) && value.version === 1 && (value.cityId === null || integer(value.cityId, 1))
    && (value.basket === null || validBasket(value.basket)) && Array.isArray(value.history)
    && value.history.every(validEstimate)) {
    // Older records have no theme. Ignore an invalid preference and keep the basket.
    const theme = value.theme === 'light' || value.theme === 'dark' || value.theme === 'system' ? value.theme : undefined
    return { version: 1, cityId: value.cityId, basket: value.basket, history: value.history, ...(theme && { theme }) }
  }
  throw new Error('Invalid saved household')
}
// Save the city, basket and history under one key. Let storage errors reach App so it
// can tell the shopper when a change could not be saved.
export function persistHousehold(household: Household) {
  localStorage.setItem(key, JSON.stringify(household))
}
