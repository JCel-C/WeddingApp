import { expect, test } from 'vitest'
import { dateInZone, formatPlainDate } from './dates'

test('a plain date stays on the same day', () => {
  expect(formatPlainDate('2027-03-01')).toBe('1 March 2027')
})

test('a moment falls on the date of the venue, not of UTC', () => {
  expect(dateInZone('2027-03-01T21:59:59Z', 'Africa/Johannesburg')).toBe('2027-03-01')
  expect(dateInZone('2027-03-01T22:00:00Z', 'Africa/Johannesburg')).toBe('2027-03-02')
})
