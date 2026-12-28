import { expect, test } from 'vitest'
import { dateInZone, formatPlainDate, formatMoment } from './dates'

test('a plain date stays on the same day', () => {
  expect(formatPlainDate('2027-03-01')).toBe('1 March 2027')
})

test('a moment falls on the date of the venue, not of UTC', () => {
  expect(dateInZone('2027-03-01T21:59:59Z', 'Africa/Johannesburg')).toBe('2027-03-01')
  expect(dateInZone('2027-03-01T22:00:00Z', 'Africa/Johannesburg')).toBe('2027-03-02')
})

test('a moment is shown in the venue’s time zone', () => {
  expect(formatMoment('2026-12-28T22:05:00Z', 'Africa/Johannesburg')).toMatch(/^29 Dec 2026,? 00:05$/)
})
