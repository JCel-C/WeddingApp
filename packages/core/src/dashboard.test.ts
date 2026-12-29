import { describe, expect, test } from 'vitest'
import { venueAvailability, venueDashboard } from './dashboard'
import { countdown, daysUntil } from './dates'

const today = '2027-03-10'
const ready = { coupleNames: 'A & B', finalised: false, hasRoom: true, hasMenu: true, coupleInvited: true, costs: [], supplies: [], counts: { guests: 10, tables: 1 } }
const cost = (cents: number, due_date: string | null) => ({
  id: 'c', description: 'X', quantity: 1, unit_price_cents: cents, due_date, version: 1, created_at: '', wedding_payments: [],
})

/** For a venue without a usual supply list. */
const quick = (rows: Parameters<typeof venueDashboard>[0], day: string) => venueDashboard(rows, day, false)

describe('venueDashboard', () => {
  test('an empty venue has nothing to show', () => {
    expect(quick([], today)).toEqual({ upcoming: [], finalised: 0, owed: 0, late: 0, attention: [] })
  })
  test('lists upcoming weddings by date, with today and without yesterday', () => {
    const { upcoming, finalised } = quick(
      [
        { ...ready, id: 'later', date: '2027-09-01' },
        { ...ready, id: 'today', date: today, finalised: true },
        { ...ready, id: 'yesterday', date: '2027-03-09', finalised: true },
      ],
      today,
    )
    expect(upcoming.map((wedding) => wedding.id)).toEqual(['today', 'later'])
    expect(finalised).toBe(1)
  })
  test('asks for final numbers from 14 days before, until they are in', () => {
    const kinds = (date: string, finalised = false) =>
      quick([{ ...ready, id: 'x', date, finalised }], today).attention.flatMap((wedding) => wedding.attention)
    expect(kinds('2027-03-25')).toEqual([])
    expect(kinds('2027-03-24')).toEqual([{ kind: 'final-numbers', days: 14 }])
    expect(kinds(today)).toEqual([{ kind: 'final-numbers', days: 0 }])
    expect(kinds(today, true)).toEqual([])
    expect(kinds('2027-03-09')).toEqual([])
  })
  test('says what is missing, but not for a wedding that has passed', () => {
    const bare = { ...ready, hasRoom: false, hasMenu: false, coupleInvited: false }
    const { attention } = quick(
      [
        { ...bare, id: 'new', date: '2027-09-01' },
        { ...bare, id: 'past', date: '2027-01-01' },
      ],
      today,
    )
    expect(attention.map(({ id, attention }) => [id, attention.map((item) => item.kind)])).toEqual([
      ['new', ['no-couple', 'no-room', 'no-menu']],
    ])
  })
  test('adds up money over all weddings, and keeps late money of a past wedding in sight', () => {
    const board = quick(
      [
        { ...ready, id: 'past', date: '2027-01-01', finalised: true, costs: [cost(500, '2027-02-01')] },
        { ...ready, id: 'next', date: '2027-09-01', costs: [cost(300, today), cost(200, null)] },
      ],
      today,
    )
    expect([board.owed, board.late]).toEqual([1000, 500])
    expect(board.attention).toMatchObject([{ id: 'past', attention: [{ kind: 'late-costs', amount: 500 }] }])
  })
})

test('days are counted by the calendar', () => {
  expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2)
  expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1)
  expect(['2027-03-12', '2027-03-11', today, '2027-03-09', '2027-03-08'].map((date) => countdown(date, today))).toEqual([
    'In 2 days', 'Tomorrow', 'Today', 'Yesterday', '2 days ago',
  ])
})

describe('venueAvailability', () => {
  const setup = {
    rooms: [
      { id: 'hall', name: 'Hall', maxSeatedGuests: 160 },
      { id: 'barn', name: 'Barn', maxSeatedGuests: 80 },
    ],
    tableTypes: [
      { id: 'round', name: 'Round', seats: 10, quantityOwned: 3 },
      { id: 'long', name: 'Long', seats: 8, quantityOwned: 2 },
    ],
  }
  const wedding = (coupleNames: string, roomId: string | null, tables: string[]) => ({ coupleNames, roomId, tables })

  test('everything is free on a day without weddings', () => {
    expect(venueAvailability({ ...setup, weddings: [] })).toMatchObject({
      freeRooms: 2, freeTables: 5, ownedTables: 5, freeSeats: 46, withoutPlan: [],
    })
  })
  test('takes off the room and the tables that a wedding uses', () => {
    const found = venueAvailability({ ...setup, weddings: [wedding('A & B', 'hall', ['round', 'round', 'long'])] })
    expect(found).toMatchObject({ freeRooms: 1, freeTables: 2, freeSeats: 18 })
    expect(found.rooms.map((room) => room.usedBy)).toEqual([['A & B'], []])
    expect(found.tables.map((type) => [type.used, type.free, type.short])).toEqual([[2, 1, 0], [1, 1, 0]])
  })
  test('shows a shortage and a shared room when two weddings clash, without hiding other free tables', () => {
    const found = venueAvailability({
      ...setup,
      weddings: [wedding('A & B', 'hall', ['round', 'round']), wedding('C & D', 'hall', ['round', 'round'])],
    })
    expect(found.rooms[0]!.usedBy).toEqual(['A & B', 'C & D'])
    expect(found.tables[0]).toMatchObject({ free: 0, short: 1 })
    expect(found.freeTables).toBe(2)
  })
  test('names the couples who have not placed tables yet', () => {
    expect(venueAvailability({ ...setup, weddings: [wedding('A & B', null, [])] })).toMatchObject({
      freeRooms: 2, freeTables: 5, withoutPlan: ['A & B'],
    })
  })
})

test('supplies need attention until the day itself, also after the final numbers are in', () => {
  const supply = (change = {}) => ({
    id: 's', version: 1, name: 'Napkins', category: 'linen', basis: 'guest', amount: 1, per: 1, spare_percent: 0, supplier: '',
    order_days_before: 14, supply_item_id: null, status: 'to_order', ordered_quantity: null, ...change,
  })
  const items = (date: string, supplies: ReturnType<typeof supply>[], usual = true) =>
    venueDashboard([{ ...ready, id: 'x', date, finalised: true, supplies }], today, usual).attention.flatMap(({ attention }) => attention)
  expect(items('2027-03-24', [supply()])).toEqual([])
  expect(items('2027-03-23', [supply()])).toEqual([{ kind: 'late-supplies', count: 1 }])
  expect(items(today, [supply({ status: 'arrived', ordered_quantity: 9 })])).toEqual([{ kind: 'short-supplies', count: 1 }])
  expect(items('2027-03-09', [supply()])).toEqual([])
  expect(items('2027-09-01', [])).toEqual([{ kind: 'no-supplies' }])
  expect(items('2027-09-01', [], false)).toEqual([])
})
