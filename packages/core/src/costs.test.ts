import { describe, expect, test } from 'vitest'
import { costSchema, costsOverview, formatRand, parseRand, paymentSchema } from './costs'

const plain = (text: string) => text.replace(/\u00a0/g, ' ')

test.each([
  [0, 'R0.00'],
  [5, 'R0.05'],
  [99_999, 'R999.99'],
  [100_000, 'R1 000.00'],
  [123_456_789, 'R1 234 567.89'],
  [-150, '-R1.50'],
])('%i cents is shown as %s', (cents, text) => {
  expect(plain(formatRand(cents))).toBe(text)
})

describe('reading a typed amount', () => {
  test.each([
    ['12500', 1_250_000],
    ['12500.5', 1_250_050],
    ['12500,50', 1_250_050],
    ['R12 500,50', 1_250_050],
    ['r 12 500', 1_250_000],
    ['12,500.00', 1_250_000],
    ['1,500', 150_000],
    ['1 234 567.89', 123_456_789],
    ['0.01', 1],
    ['19.99', 1999],
    [' 7 ', 700],
  ])('“%s” is %i cents', (text, cents) => expect(parseRand(text)).toBe(cents))

  test.each(['', 'R', 'abc', '-5', '1.500', '1 5', '12 50', '1,5,0', '1.234.567', '5.', '.5', '1e3', '99999999999999999999'])(
    '“%s” is refused instead of guessed',
    (text) => expect(parseRand(text)).toBeNull(),
  )

  test('gives back every amount it shows', () => {
    for (let cents = 0; cents < 300_000; cents += 7) expect(parseRand(formatRand(cents))).toBe(cents)
  })
})

const payment = (amount: number, extra = {}) => ({
  id: `p${amount}`, amount_cents: amount, method: 'cash', paid_on: '2027-01-01', reference: '',
  cancelled_at: null, cancel_reason: null, created_at: '2027-01-01T00:00:00Z', ...extra,
})
const cost = (id: string, price: number, due: string | null, payments: ReturnType<typeof payment>[] = [], quantity = 1) => ({
  id, description: id, quantity, unit_price_cents: price, due_date: due, version: 1,
  created_at: '2027-01-01T00:00:00Z', wedding_payments: payments,
})

describe('adding up', () => {
  test('counts part payments, and leaves out cancelled ones', () => {
    const cancelled = payment(400, { cancelled_at: '2027-01-02T00:00:00Z', cancel_reason: 'Typed twice' })
    const { costs, total, paid, owed } = costsOverview([cost('Menu', 65_00, null, [payment(100_00), cancelled], 3)], '2027-02-01')
    expect({ total, paid, owed }).toEqual({ total: 195_00, paid: 100_00, owed: 95_00 })
    expect(costs[0]!.payments.map((one) => one.cancelled).sort()).toEqual(['Typed twice', null])
  })

  test('a cost is late from the day after it was due, until it is paid in full', () => {
    const state = (today: string, paid: number) =>
      costsOverview([cost('Hire', 100, '2027-02-01', paid ? [payment(paid)] : [])], today).costs[0]!.state
    expect(state('2027-02-01', 0)).toBe('owed')
    expect(state('2027-02-02', 0)).toBe('late')
    expect(state('2027-02-02', 99)).toBe('late')
    expect(state('2027-02-02', 100)).toBe('paid')
  })

  test('the next to pay is the earliest unpaid, and costs without a date come last', () => {
    const rows = [cost('No date', 1, null), cost('Later', 2, '2027-05-01'), cost('Paid', 4, '2027-01-01', [payment(4)]), cost('Soon', 8, '2027-03-01')]
    const overview = costsOverview(rows, '2027-04-01')
    expect(overview.costs.map((one) => one.id)).toEqual(['Paid', 'Soon', 'Later', 'No date'])
    expect(overview.next?.id).toBe('Soon')
    expect(overview.late).toBe(8)
    expect(costsOverview([], '2027-04-01')).toMatchObject({ total: 0, paid: 0, owed: 0, late: 0, next: undefined })
  })

  test('the totals always agree, for 2,000 made-up weddings', () => {
    let seed = 7
    const random = (limit: number) => (seed = (seed * 48271) % 2147483647) % limit
    for (let wedding = 0; wedding < 2000; wedding++) {
      const rows = Array.from({ length: random(8) }, (_, index) => {
        const price = 1 + random(1_000_000)
        const quantity = 1 + random(200)
        const first = random(price * quantity)
        const payments = first ? [payment(first), payment(5, { cancelled_at: 'x', cancel_reason: 'y' })] : []
        return cost(String(index), price, random(2) ? '2027-01-01' : null, payments, quantity)
      })
      const all = costsOverview(rows, '2027-06-01')
      expect(all.paid + all.owed).toBe(all.total)
      expect(all.late).toBeLessThanOrEqual(all.owed)
      expect(Number.isSafeInteger(all.total)).toBe(true)
    }
  })
})

test('costs and payments are whole, positive amounts with real dates', () => {
  const good = { description: ' Hire ', quantity: 1, unitPriceCents: 100, dueDate: null }
  expect(costSchema.parse(good).description).toBe('Hire')
  for (const bad of [{ description: ' ' }, { quantity: 0 }, { quantity: 1.5 }, { unitPriceCents: 0 }, { unitPriceCents: 1.5 }, { unitPriceCents: null }, { dueDate: '2027-02-30' }]) {
    expect(costSchema.safeParse({ ...good, ...bad }).success).toBe(false)
  }
  const paid = { id: '6f8f0b7e-6d0c-4a53-9f0e-0f6f3f0b7a11', amountCents: 1, method: 'cash', paidOn: '2027-01-01', reference: '' }
  expect(paymentSchema.safeParse(paid).success).toBe(true)
  for (const bad of [{ amountCents: -1 }, { method: 'online' }, { paidOn: '' }, { id: 'x' }]) {
    expect(paymentSchema.safeParse({ ...paid, ...bad }).success).toBe(false)
  }
})
