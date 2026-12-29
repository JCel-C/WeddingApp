import { describe, expect, test } from 'vitest'
import { addDays } from './dates'
import { describeAmount, quantityNeeded, suppliesOverview, supplyOrderSchema, supplySchema } from './supplies'

const counts = { guests: 134, tables: 14 }
const guest = { basis: 'guest', amount: 1, per: 1, sparePercent: 0 } as const

describe('quantityNeeded', () => {
  test.each([
    [guest, 134],
    [{ ...guest, sparePercent: 5 }, 141], // 140.7
    [{ ...guest, per: 6 }, 23], // 22.3
    [{ ...guest, amount: 2, per: 10, sparePercent: 10 }, 30], // 29.48
    [{ ...guest, basis: 'table', amount: 3 }, 42],
    [{ ...guest, basis: 'fixed', amount: 4 }, 4],
  ] as const)('%o needs %i', (supply, needed) => {
    expect(quantityNeeded(supply, counts)).toBe(needed)
  })

  test('a whole result is never rounded up', () => {
    expect(quantityNeeded({ ...guest, sparePercent: 10 }, { guests: 110, tables: 0 })).toBe(121)
    expect(quantityNeeded({ ...guest, sparePercent: 15 }, { guests: 100, tables: 0 })).toBe(115)
    expect(quantityNeeded(guest, { guests: 0, tables: 0 })).toBe(0)
  })

  test('is always enough, and never more than needed', () => {
    for (let guests = 0; guests <= 300; guests++) {
      for (const [amount, per, sparePercent] of [[1, 1, 5], [2, 3, 7], [1, 8, 33], [5, 2, 100]] as const) {
        const needed = quantityNeeded({ basis: 'guest', amount, per, sparePercent }, { guests, tables: 0 })
        const exact = amount * guests * (100 + sparePercent)
        expect(needed * per * 100).toBeGreaterThanOrEqual(exact)
        expect((needed - 1) * per * 100).toBeLessThan(Math.max(exact, 1))
      }
    }
  })
})

test('describeAmount says the rule in words', () => {
  expect(describeAmount(guest)).toBe('1 for every guest')
  expect(describeAmount({ basis: 'table', amount: 2, per: 3, sparePercent: 10 })).toBe('2 for every 3 tables, plus 10% spare')
  expect(describeAmount({ ...guest, basis: 'fixed', amount: 4 })).toBe('4 in total')
})

test('a fixed number has no spares, and orders need a quantity', () => {
  const supply = { name: ' Lights ', category: 'equipment', basis: 'fixed', amount: 4, per: 9, sparePercent: 50, supplier: '', orderDaysBefore: 7 }
  const parsed = supplySchema.parse(supply)
  expect(parsed).toMatchObject({ name: 'Lights', per: 1, sparePercent: 0 })
  // The server checks what the form already checked.
  expect(supplySchema.parse(parsed)).toEqual(parsed)
  for (const wrong of [{ amount: 0 }, { amount: 1.5 }, { sparePercent: 101 }, { orderDaysBefore: -1 }, { name: ' ' }, { category: 'x' }]) {
    expect(supplySchema.safeParse({ ...supply, ...wrong }).success).toBe(false)
  }
  const order = (status: string, orderedQuantity: number | null) => supplyOrderSchema.safeParse({ version: 1, status, orderedQuantity }).success
  expect([order('to_order', null), order('ordered', 5), order('arrived', 5)]).toEqual([true, true, true])
  expect([order('to_order', 5), order('ordered', null), order('arrived', 0)]).toEqual([false, false, false])
})

test('addDays crosses months and years', () => {
  expect(addDays('2027-01-05', -14)).toBe('2026-12-22')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
})

describe('suppliesOverview', () => {
  const row = (name: string, change = {}) => ({
    id: name, version: 1, name, category: 'linen', basis: 'guest', amount: 1, per: 1, spare_percent: 0, supplier: '',
    order_days_before: 10, supply_item_id: null, status: 'to_order', ordered_quantity: null, ...change,
  })
  const view = (rows: ReturnType<typeof row>[], today: string) => suppliesOverview(rows, counts, '2027-03-20', today)

  test('an order is late from the day after its order-by date, until it is made', () => {
    expect(view([row('A')], '2027-03-10')).toMatchObject({ late: 0, supplies: [{ orderBy: '2027-03-10', needed: 134 }] })
    expect(view([row('A')], '2027-03-11').late).toBe(1)
    expect(view([row('A', { status: 'ordered', ordered_quantity: 134 })], '2027-03-11').late).toBe(0)
  })

  test('it warns when more is needed than was ordered, and not when there is enough', () => {
    const { supplies, short } = view(
      [row('A', { status: 'ordered', ordered_quantity: 120 }), row('B', { status: 'arrived', ordered_quantity: 144 }), row('C')],
      '2027-01-01',
    )
    expect(short).toBe(1)
    expect(supplies.map((supply) => supply.short)).toEqual([14, 0, 0])
  })

  test('groups follow the categories, with the soonest order first', () => {
    const overview = view(
      [row('Roses', { category: 'flowers' }), row('Napkins'), row('Cloths', { order_days_before: 30 }), row('Chairs', { category: 'furniture', status: 'arrived', ordered_quantity: 134 })],
      '2027-01-01',
    )
    expect(overview.groups.map(({ category, supplies }) => [category, supplies.map(({ name }) => name)])).toEqual([
      ['furniture', ['Chairs']],
      ['linen', ['Cloths', 'Napkins']],
      ['flowers', ['Roses']],
    ])
    expect(overview).toMatchObject({ toOrder: 3, ordered: 0, arrived: 1 })
  })
})
