import { describe, expect, test } from 'vitest'
import {
  assignSeatSchema,
  findSpace,
  fitsInRoom,
  layoutProblems,
  nextTableLabel,
  overlaps,
  saveLayoutSchema,
  seatRefusal,
  type LayoutRules,
  type LayoutTable,
} from './layout'

const round = { id: crypto.randomUUID(), name: 'Round', shape: 'round' as const, widthMm: 2000, lengthMm: 2000, seats: 10, quantityOwned: 3 }
const long = { id: crypto.randomUUID(), name: 'Long', shape: 'rectangular' as const, widthMm: 1000, lengthMm: 3000, seats: 8, quantityOwned: 9 }
const rules: LayoutRules = {
  room: {
    widthMm: 10_000,
    lengthMm: 12_000,
    maxSeatedGuests: 36,
    obstacles: [{ label: 'Bar', xMm: 0, yMm: 0, widthMm: 3000, lengthMm: 1000 }],
  },
  tableTypes: [round, long],
}
const at = (type: { id: string }, xMm: number, yMm: number, rotationDegrees = 0, label = 'A'): LayoutTable => ({
  tableTypeId: type.id, label, xMm, yMm, rotationDegrees,
})
const messages = (...tables: LayoutTable[]) => layoutProblems(rules, tables).map((problem) => problem.message)
const outside = 'A doesn’t fit inside the room.'

describe('rule 1: no more tables than the venue owns', () => {
  const three = [at(round, 5000, 2000, 0, 'A'), at(round, 5000, 5000, 0, 'B'), at(round, 5000, 8000, 0, 'C')]
  test('all of them is fine, and one more is not', () => {
    expect(messages(...three)).toEqual([])
    expect(messages(...three, at(round, 2000, 8000, 0, 'D'))).toContain('Your venue owns 3 of “Round”. This plan uses 4.')
  })
  test('a table of an unknown kind is refused', () => {
    expect(messages(at({ id: crypto.randomUUID() }, 5000, 5000))).toEqual([
      'Your venue no longer has the kind of table used for A.',
    ])
  })
})

describe('rule 2: inside the room, with rotation', () => {
  test.each([
    ['round, touching the left wall', at(round, 1000, 5000), []],
    ['round, 1 mm through the left wall', at(round, 999, 5000), [outside]],
    ['round, touching the far corner', at(round, 9000, 11_000), []],
    ['round, 1 mm through the right wall', at(round, 9001, 5000), [outside]],
    ['round, 1 mm through the bottom wall', at(round, 5000, 11_001), [outside]],
    ['long, touching the left wall', at(long, 500, 5000), []],
    ['the same place, turned a quarter', at(long, 500, 5000, 90), [outside]],
    ['turned a quarter, touching the left wall', at(long, 1500, 5000, 90), []],
    ['turned a quarter, 1 mm through it', at(long, 1499, 5000, 90), [outside]],
    ['turned three quarters, touching the right wall', at(long, 8500, 5000, 270), []],
    ['upright at the bottom wall', at(long, 5000, 10_500, 180), []],
    ['upright, 1 mm through the bottom wall', at(long, 5000, 10_501, 180), [outside]],
    // At 45°, half of (1000 + 3000) × cos 45° is 1414.2 mm.
    ['at 45°, just inside the left wall', at(long, 1415, 5000, 45), []],
    ['at 45°, a corner through the left wall', at(long, 1414, 5000, 45), [outside]],
    ['at 135°, just inside the right wall', at(long, 8585, 5000, 135), []],
    ['at 135°, a corner through the right wall', at(long, 8586, 5000, 135), [outside]],
    // At 30°: (1000 × cos 30° + 3000 × sin 30°) / 2 = 1183.0 across, and
    // (1000 × sin 30° + 3000 × cos 30°) / 2 = 1549.04 along.
    ['at 30°, just inside the left wall', at(long, 1184, 5000, 30), []],
    ['at 30°, a corner through the left wall', at(long, 1183, 5000, 30), [outside]],
    ['at 30°, just inside the bottom wall', at(long, 5000, 10_450, 30), []],
    ['at 30°, a corner through the bottom wall', at(long, 5000, 10_451, 30), [outside]],
  ])('%s', (_, table, expected) => {
    expect(messages(table)).toEqual(expected)
  })
  test('a table larger than the room never fits', () => {
    expect(fitsInRoom({ ...long, xMm: 500, yMm: 500, rotationDegrees: 0 }, { widthMm: 1000, lengthMm: 1000 })).toBe(false)
  })
})

describe('rule 2: no overlaps, with rotation', () => {
  const b = (type: { id: string }, x: number, y: number, turn = 0) => at(type, x, y, turn, 'B')
  test.each([
    ['round tables that touch', at(round, 4000, 5000), b(round, 6000, 5000), false],
    ['round tables 1 mm too close', at(round, 4000, 5000), b(round, 5999, 5000), true],
    ['round tables whose corners would clash if they were square', at(round, 4000, 5000), b(round, 5500, 6500), false],
    ['long tables side by side', at(long, 4000, 5000), b(long, 5000, 5000), false],
    ['long tables 1 mm too close', at(long, 4000, 5000), b(long, 4999, 5000), true],
    ['long tables, one turned into the other', at(long, 4000, 5000), b(long, 5000, 5000, 90), true],
    ['long tables, one turned and touching', at(long, 4000, 5000), b(long, 6000, 5000, 90), false],
    ['a cross, where no corner is inside the other', at(long, 5000, 5000), b(long, 5000, 5000, 90), true],
    ['parallel at 45°, with a gap', at(long, 5000, 5000, 45), b(long, 5715, 5715, 45), false],
    ['parallel at 45°, too close', at(long, 5000, 5000, 45), b(long, 5700, 5700, 45), true],
    ['a round table touching a long side', at(long, 4000, 5000), b(round, 5500, 5000), false],
    ['a round table 1 mm into a long side', at(long, 4000, 5000), b(round, 5499, 5000), true],
    ['a round table past a corner', at(long, 4000, 5000), b(round, 5210, 7210), false],
    ['a round table on a corner', at(long, 4000, 5000), b(round, 5200, 7200), true],
    ['a round table where a long one turned away', at(long, 4000, 5000, 90), b(round, 4000, 6500), false],
  ])('%s', (_, first, second, clash) => {
    expect(messages(first, second)).toEqual(clash ? ['A overlaps B.'] : [])
    // The order makes no difference.
    expect(messages({ ...second, label: 'A' }, { ...first, label: 'B' })).toEqual(clash ? ['A overlaps B.'] : [])
  })
  test('one table wholly on another', () => {
    const small = { ...long, widthMm: 100, lengthMm: 100 }
    const place = { xMm: 5000, yMm: 5000, rotationDegrees: 30 }
    expect(overlaps({ ...small, ...place }, { ...round, ...place })).toBe(true)
    expect(overlaps({ ...small, ...place }, { ...long, ...place })).toBe(true)
  })
  test.each([
    ['touching the bar', at(round, 1000, 2000), []],
    ['1 mm onto the bar', at(round, 1000, 1999), ['A overlaps “Bar”.']],
    ['turned clear of the bar', at(long, 2000, 1500, 90), []],
    ['upright onto the bar', at(long, 2000, 1500), ['A overlaps “Bar”.']],
  ])('obstacles: %s', (_, table, expected) => {
    expect(messages(table)).toEqual(expected)
  })
  test('a problem points at the tables it is about', () => {
    const tables = [at(round, 8000, 8000, 0, 'A'), at(round, 4000, 5000, 0, 'B'), at(round, 4500, 5000, 0, 'C')]
    expect(layoutProblems(rules, tables)).toEqual([{ message: 'B overlaps C.', tables: [1, 2] }])
  })
})

test('rule 3: no more seats than the room allows', () => {
  const plan = [at(round, 5000, 2000, 0, 'A'), at(round, 5000, 5000, 0, 'B'), at(long, 1000, 4000, 0, 'C'), at(long, 3000, 4000, 0, 'D')]
  expect(messages(...plan)).toEqual([])
  expect(messages(...plan, at(long, 8000, 9000, 0, 'E'))).toEqual([
    'This room seats at most 36 guests. These tables have 44 seats.',
  ])
})

test('each table needs its own name', () => {
  expect(messages(at(round, 5000, 2000), at(round, 5000, 5000, 0, ' A '))).toEqual(['Two tables are called A. Give each its own name.'])
  expect(messages(at(round, 5000, 2000, 0, ' '))).toEqual(['Give every table a name.'])
  expect(nextTableLabel([{ label: 'Table 1' }, { label: 'Table 3' }, { label: 'Family' }])).toBe('Table 2')
})

test('without a room, nothing can be placed', () => {
  expect(layoutProblems({ ...rules, room: null }, [])).toEqual([])
  expect(layoutProblems({ ...rules, room: null }, [at(round, 5000, 5000)])).toHaveLength(1)
})

test('new tables go where they fit, until the room is full', () => {
  const tables: LayoutTable[] = []
  for (const type of [round, round, round, long, long]) {
    const spot = findSpace(rules, tables, type.id)!
    tables.push({ ...at(type, 0, 0, 0, nextTableLabel(tables)), ...spot })
  }
  // Too many seats, but every table has its own space.
  expect(messages(...tables)).toEqual(['This room seats at most 36 guests. These tables have 46 seats.'])
  const small = { ...rules, room: { ...rules.room!, widthMm: 2000, lengthMm: 3000 } }
  expect(findSpace(small, [at(round, 1000, 2000)], round.id)).toEqual({ xMm: 1000, yMm: 1500 })
})

test('only sensible positions can be sent', () => {
  const table = at(round, 5000, 5000)
  const valid = (change: object) => saveLayoutSchema.safeParse({ version: 1, tables: [{ ...table, ...change }] }).success
  expect(valid({})).toBe(true)
  for (const change of [{ xMm: 1.5 }, { xMm: -1 }, { yMm: NaN }, { rotationDegrees: 360 }, { label: ' ' }, { id: 'x' }]) {
    expect(valid(change), JSON.stringify(change)).toBe(false)
  }
})

describe('rule 4: seats', () => {
  const seat = { number: 8, ofSeats: 8, taken: false }
  test('a guest who is coming can have a free seat', () => {
    expect(seatRefusal({ rsvp: 'attending', invitedTo: 'both' }, seat)).toBeNull()
  })
  test('a guest invited to the ceremony only can’t', () => {
    expect(seatRefusal({ rsvp: 'attending', invitedTo: 'ceremony' }, seat)).toMatch(/ceremony only/)
    expect(seatRefusal({ rsvp: 'attending', invitedTo: 'reception' }, seat)).toBeNull()
  })
  test.each(['pending', 'declined'] as const)('a guest who is %s can’t', (rsvp) => {
    expect(seatRefusal({ rsvp, invitedTo: 'both' }, seat)).toBe('Only guests who are coming can have a seat.')
  })
  test('one guest to a seat, and only seats that exist', () => {
    expect(seatRefusal({ rsvp: 'attending', invitedTo: 'both' }, { ...seat, taken: true })).toBe('Someone already has that seat.')
    for (const number of [0, 9, 1.5]) {
      expect(seatRefusal({ rsvp: 'attending', invitedTo: 'both' }, { ...seat, number })).toBe('This table doesn’t have that seat.')
    }
  })
  test('a change needs somewhere to come from or go to', () => {
    const guestId = crypto.randomUUID()
    expect(assignSeatSchema.safeParse({ guestId, from: null, to: null }).success).toBe(false)
    expect(assignSeatSchema.safeParse({ guestId, from: null, to: { tableId: guestId, seatNumber: 1 } }).success).toBe(true)
  })
})
