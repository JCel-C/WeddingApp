import { z } from 'zod'
import { addDays } from './dates'

export const supplyCategoryLabels = {
  furniture: 'Furniture',
  linen: 'Linen',
  tableware: 'Tableware',
  flowers: 'Flowers',
  decor: 'Candles and decor',
  drinks: 'Drinks',
  food: 'Food',
  equipment: 'Equipment',
  other: 'Other',
} as const
export type SupplyCategory = keyof typeof supplyCategoryLabels
const categories = Object.keys(supplyCategoryLabels) as [SupplyCategory, ...SupplyCategory[]]

const whole = (message: string, min: number, max: number) => z.number({ error: message }).int(message).min(min, message).max(max, message)

/** Something a wedding needs: on the venue's usual list, or on the list of one wedding. */
export const supplySchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use a shorter name.'),
    category: z.enum(categories),
    /** "2 for every 10 guests" is an amount of 2, per 10. */
    basis: z.enum(['guest', 'table', 'fixed']),
    amount: whole('Enter how many, as a whole number from 1 to 10000.', 1, 10_000),
    per: whole('Enter a whole number of guests or tables, from 1 to 1000.', 1, 1000),
    sparePercent: whole('Enter the spares as a whole number from 0 to 100.', 0, 100),
    /** Only a name. Contact details don't belong here. */
    supplier: z.string().trim().max(100, 'Use a shorter supplier name.'),
    orderDaysBefore: whole('Enter the days before the wedding, from 0 to 365.', 0, 365),
  })
  // A fixed number is exactly what was typed.
  .transform((supply) => (supply.basis === 'fixed' ? { ...supply, per: 1, sparePercent: 0 } : supply))
export type Supply = z.infer<typeof supplySchema>

export const supplyStatusLabels = { to_order: 'To order', ordered: 'Ordered', arrived: 'Arrived' } as const
export type SupplyStatus = keyof typeof supplyStatusLabels

/** What was ordered is written down, so a later change in numbers shows. */
export const supplyOrderSchema = z
  .object({
    version: z.number().int(),
    status: z.enum(Object.keys(supplyStatusLabels) as [SupplyStatus, ...SupplyStatus[]]),
    orderedQuantity: whole('Enter how many were ordered.', 1, 10_000_000).nullable(),
  })
  .refine(({ status, orderedQuantity }) => (status === 'to_order') === (orderedQuantity === null), 'Enter how many were ordered.')
export type SupplyOrder = z.infer<typeof supplyOrderSchema>

export const supplyColumns = 'id, version, name, category, basis, amount, per, spare_percent, supplier, order_days_before'
export const weddingSupplyColumns = `${supplyColumns}, supply_item_id, status, ordered_quantity` as const

interface SupplyRow {
  id: string
  version: number
  name: string
  category: string
  basis: string
  amount: number
  per: number
  spare_percent: number
  supplier: string
  order_days_before: number
}
interface WeddingSupplyRow extends SupplyRow {
  supply_item_id: string | null
  status: string
  ordered_quantity: number | null
}

export function toSupply(row: SupplyRow): Supply & { id: string; version: number } {
  return {
    id: row.id,
    version: row.version,
    name: row.name,
    category: row.category as SupplyCategory,
    basis: row.basis as Supply['basis'],
    amount: row.amount,
    per: row.per,
    sparePercent: row.spare_percent,
    supplier: row.supplier,
    orderDaysBefore: row.order_days_before,
  }
}

export interface SupplyCounts {
  /** Only guests who said they are coming. */
  guests: number
  tables: number
}

type Amount = Pick<Supply, 'basis' | 'amount' | 'per' | 'sparePercent'>

/** How many to get. Rounded up once, at the end, so spares are never lost to rounding. */
export function quantityNeeded({ basis, amount, per, sparePercent }: Amount, counts: SupplyCounts): number {
  if (basis === 'fixed') return amount
  const count = basis === 'guest' ? counts.guests : counts.tables
  return Math.ceil((amount * count * (100 + sparePercent)) / (per * 100))
}

/** The rule in words, such as "1 for every 6 guests, plus 10% spare". */
export function describeAmount({ basis, amount, per, sparePercent }: Amount): string {
  if (basis === 'fixed') return `${amount} in total`
  return `${amount} for every ${per === 1 ? basis : `${per} ${basis}s`}${sparePercent > 0 ? `, plus ${sparePercent}% spare` : ''}`
}

/** One wedding's list, with what to order, by when, and what no longer adds up. */
export function suppliesOverview(rows: WeddingSupplyRow[], counts: SupplyCounts, weddingDate: string, today: string) {
  const supplies = rows
    .map((row) => {
      const supply = toSupply(row)
      const needed = quantityNeeded(supply, counts)
      const orderBy = addDays(weddingDate, -supply.orderDaysBefore)
      const status = row.status as SupplyStatus
      return {
        ...supply,
        supplyItemId: row.supply_item_id,
        status,
        ordered: row.ordered_quantity,
        needed,
        orderBy,
        late: status === 'to_order' && orderBy < today,
        /** How many too few were ordered, now that the numbers changed. */
        short: row.ordered_quantity === null ? 0 : Math.max(needed - row.ordered_quantity, 0),
      }
    })
    .sort(
      (a, b) =>
        categories.indexOf(a.category) - categories.indexOf(b.category) ||
        a.orderBy.localeCompare(b.orderBy) ||
        a.name.localeCompare(b.name),
    )
  const count = (status: SupplyStatus) => supplies.filter((supply) => supply.status === status).length
  return {
    supplies,
    groups: categories
      .map((category) => ({ category, supplies: supplies.filter((supply) => supply.category === category) }))
      .filter((group) => group.supplies.length > 0),
    toOrder: count('to_order'),
    ordered: count('ordered'),
    arrived: count('arrived'),
    late: supplies.filter((supply) => supply.late).length,
    short: supplies.filter((supply) => supply.short > 0).length,
  }
}
export type SuppliesOverview = ReturnType<typeof suppliesOverview>
export type WeddingSupply = SuppliesOverview['supplies'][number]
