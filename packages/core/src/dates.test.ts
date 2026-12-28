import { expect, test } from 'vitest'
import { formatPlainDate } from './dates'

test('a plain date stays on the same day', () => {
  expect(formatPlainDate('2027-03-01')).toBe('1 March 2027')
})
