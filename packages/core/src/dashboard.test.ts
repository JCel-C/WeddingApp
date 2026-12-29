import { describe, expect, test } from 'vitest'
import { venueDashboard } from './dashboard'
import { countdown, daysUntil } from './dates'

const today = '2027-03-10'
const ready = { coupleNames: 'A & B', finalised: false, hasRoom: true, hasMenu: true, coupleInvited: true, costs: [] }
const cost = (cents: number, due_date: string | null) => ({
  id: 'c', description: 'X', quantity: 1, unit_price_cents: cents, due_date, version: 1, created_at: '', wedding_payments: [],
})

describe('venueDashboard', () => {
  test('an empty venue has nothing to show', () => {
    expect(venueDashboard([], today)).toEqual({ upcoming: [], finalised: 0, owed: 0, late: 0, attention: [] })
  })
  test('lists upcoming weddings by date, with today and without yesterday', () => {
    const { upcoming, finalised } = venueDashboard(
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
      venueDashboard([{ ...ready, id: 'x', date, finalised }], today).attention.flatMap((wedding) => wedding.attention)
    expect(kinds('2027-03-25')).toEqual([])
    expect(kinds('2027-03-24')).toEqual([{ kind: 'final-numbers', days: 14 }])
    expect(kinds(today)).toEqual([{ kind: 'final-numbers', days: 0 }])
    expect(kinds(today, true)).toEqual([])
    expect(kinds('2027-03-09')).toEqual([])
  })
  test('says what is missing, but not for a wedding that has passed', () => {
    const bare = { ...ready, hasRoom: false, hasMenu: false, coupleInvited: false }
    const { attention } = venueDashboard(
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
    const board = venueDashboard(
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
