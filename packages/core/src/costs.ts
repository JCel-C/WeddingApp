import { z } from 'zod'

/** Money is always whole cents, in rand. */
const cents = (message: string) => z.number({ error: message }).int(message).min(1, message).max(1_000_000_000, message)

const group = '\u00a0'

/** Cents as people here write them, such as "R12 500.00". The same on every device. */
export function formatRand(amount: number): string {
  const whole = Math.trunc(Math.abs(amount) / 100).toString().replace(/\B(?=(\d{3})+$)/g, group)
  const rest = (Math.abs(amount) % 100).toString().padStart(2, '0')
  return `${amount < 0 ? '-' : ''}R${whole}.${rest}`
}

/**
 * Reads an amount as people type it: "12500", "R12 500,50" or "12,500.00".
 * null for anything that could mean two things, such as "1.500".
 */
export function parseRand(text: string): number | null {
  const typed = text.replace(/\u00a0/g, ' ').trim().replace(/^R\s*/i, '')
  const found =
    /^(\d+)(?:[.,](\d{1,2}))?$/.exec(typed) ??
    /^(\d{1,3}(?: \d{3})+)(?:[.,](\d{1,2}))?$/.exec(typed) ??
    /^(\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(typed)
  if (!found) return null
  const amount = Number(found[1]!.replace(/[ ,]/g, '')) * 100 + Number((found[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(amount) ? amount : null
}

/** Something the couple owes their venue. */
export const costSchema = z.object({
  description: z.string().trim().min(1, 'Say what the cost is for.').max(200, 'Use a shorter description.'),
  quantity: z
    .number({ error: 'Enter how many.' })
    .int('Enter a whole number for how many.')
    .min(1, 'Enter how many.')
    .max(10_000, 'Enter a smaller number for how many.'),
  unitPriceCents: cents('Enter a price, such as 12500 or 12500.50.'),
  dueDate: z.iso.date('Enter a valid due date.').nullable(),
})
export type Cost = z.infer<typeof costSchema>

export const paymentMethodLabels = { bank_transfer: 'Bank transfer', cash: 'Cash', card: 'Card at the venue' } as const
export type PaymentMethod = keyof typeof paymentMethodLabels
const paymentMethodSchema = z.enum(Object.keys(paymentMethodLabels) as [PaymentMethod, ...PaymentMethod[]])

/** Money the venue received outside the app. */
export const paymentSchema = z.object({
  /** Made by the form, so sending it twice records it once. */
  id: z.uuid(),
  amountCents: cents('Enter the amount, such as 12500 or 12500.50.'),
  method: paymentMethodSchema,
  paidOn: z.iso.date('Enter the date it was paid.'),
  reference: z.string().trim().max(100, 'Use a shorter reference.'),
})
export type Payment = z.infer<typeof paymentSchema>

export const cancelPaymentSchema = z.object({
  reason: z.string().trim().min(1, 'Say why you’re cancelling it.').max(200, 'Use a shorter reason.'),
})

/** What the app and the console read to show costs. Oldest due first, and those without a date last. */
export const costColumns = `id, description, quantity, unit_price_cents, due_date, version, created_at,
  wedding_payments (id, amount_cents, method, paid_on, reference, cancelled_at, cancel_reason, created_at)` as const

interface CostRow {
  id: string
  description: string
  quantity: number
  unit_price_cents: number
  due_date: string | null
  version: number
  created_at: string
  wedding_payments: {
    id: string
    amount_cents: number
    method: string
    paid_on: string
    reference: string
    cancelled_at: string | null
    cancel_reason: string | null
    created_at: string
  }[]
}

export type CostState = 'paid' | 'late' | 'owed'

/** Sorts after every real date. */
const noDate = '9999-12-31'

/** Adds everything up. `today` is the plain date at the venue. */
export function costsOverview(rows: CostRow[], today: string) {
  const costs = rows
    .map((row) => {
      const payments = row.wedding_payments
        .map((payment) => ({
          id: payment.id,
          amountCents: payment.amount_cents,
          method: paymentMethodSchema.parse(payment.method),
          paidOn: payment.paid_on,
          reference: payment.reference,
          /** Why it was cancelled, or null while it counts. */
          cancelled: payment.cancelled_at === null ? null : (payment.cancel_reason ?? ''),
          createdAt: payment.created_at,
        }))
        .sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.createdAt.localeCompare(b.createdAt))
      const total = row.quantity * row.unit_price_cents
      const paid = sum(payments.filter((payment) => payment.cancelled === null).map((payment) => payment.amountCents))
      const owed = total - paid
      const state: CostState = owed <= 0 ? 'paid' : row.due_date !== null && row.due_date < today ? 'late' : 'owed'
      return {
        id: row.id,
        version: row.version,
        description: row.description,
        quantity: row.quantity,
        unitPriceCents: row.unit_price_cents,
        dueDate: row.due_date,
        createdAt: row.created_at,
        payments,
        total,
        paid,
        owed,
        state,
      }
    })
    .sort(
      (a, b) =>
        (a.dueDate ?? noDate).localeCompare(b.dueDate ?? noDate) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    )
  return {
    costs,
    total: sum(costs.map((cost) => cost.total)),
    paid: sum(costs.map((cost) => cost.paid)),
    owed: sum(costs.map((cost) => cost.owed)),
    late: sum(costs.filter((cost) => cost.state === 'late').map((cost) => cost.owed)),
    /** What to pay next, or undefined when nothing is owed. */
    next: costs.find((cost) => cost.owed > 0),
  }
}
export type CostsOverview = ReturnType<typeof costsOverview>
export type CostItem = CostsOverview['costs'][number]

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0)
