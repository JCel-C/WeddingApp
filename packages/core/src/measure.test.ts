import { expect, test } from 'vitest'
import { metresToMm, mmToMetres } from './measure'

test.each([
  ['12', 12000],
  ['7.5', 7500],
  ['7,5', 7500],
  ['1.8', 1800],
  ['0.905', 905],
  [' 2.05 ', 2050],
])('reads %s metres as %i mm', (text, mm) => {
  expect(metresToMm(text)).toBe(mm)
})

test.each(['', 'abc', '-1', '1.2345', '1.2.3', '1e3', '7.'])('refuses "%s"', (text) => {
  expect(metresToMm(text)).toBeNull()
})

test('every whole millimetre survives being shown and read again', () => {
  for (let mm = 0; mm < 30_000; mm += 7) expect(metresToMm(mmToMetres(mm))).toBe(mm)
})
