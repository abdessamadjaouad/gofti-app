import type { Basket, BasketLine, Estimate } from './basket'

const key = 'gofti.household.v1'
export interface Household {
  version: 1
  cityId: number | null
  basket: Basket | null
  history: Estimate[]
}
export const emptyHousehold: Household = { version: 1, cityId: null, basket: null, history: [] }

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function integer(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
}
function validLine(line: unknown): line is BasketLine {
  return record(line) && integer(line.id, 1) && typeof line.name === 'string'
    && ['g', 'ml', 'piece'].includes(String(line.unit)) && integer(line.quantity, 1)
    && integer(line.reference_period, 1)
    && (line.reference_quantity === null || integer(line.reference_quantity, 1))
    && (line.price_milli_mad === null || (integer(line.price_milli_mad, 0) && line.reference_quantity !== null))
}
function validBasket(value: unknown): value is Basket {
  return record(value) && record(value.city) && integer(value.city.id, 1)
    && typeof value.city.name === 'string' && integer(value.city.reference_year, 1)
    && typeof value.source === 'string' && Array.isArray(value.lines) && value.lines.every(validLine)
}
function validEstimate(value: unknown): value is Estimate {
  return record(value) && validBasket(value.basket) && typeof value.savedAt === 'string'
    && Number.isFinite(Date.parse(value.savedAt)) && typeof value.complete === 'boolean'
    && typeof value.subtotalCents === 'string' && /^\d+$/.test(value.subtotalCents)
}
export function restoreHousehold(): Household {
  const raw = localStorage.getItem(key)
  if (raw === null) return emptyHousehold
  const value: unknown = JSON.parse(raw)
  if (record(value) && value.version === 1 && (value.cityId === null || integer(value.cityId, 1))
    && (value.basket === null || validBasket(value.basket)) && Array.isArray(value.history)
    && value.history.every(validEstimate)) {
    return { version: 1, cityId: value.cityId, basket: value.basket, history: value.history }
  }
  throw new Error('Invalid saved household')
}
export function persistHousehold(household: Household) {
  localStorage.setItem(key, JSON.stringify(household))
}
