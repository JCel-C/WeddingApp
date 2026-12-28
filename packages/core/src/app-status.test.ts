import { expect, test } from 'vitest'
import { appStatusSchema, productName } from './index'

test('accepts a status row and drops other columns', () => {
  expect(appStatusSchema.parse({ id: 1, message: 'Hello' })).toEqual({ message: 'Hello' })
})

test('rejects a missing or empty message', () => {
  expect(appStatusSchema.safeParse({}).success).toBe(false)
  expect(appStatusSchema.safeParse({ message: '' }).success).toBe(false)
})

test('has a product name', () => {
  expect(productName).not.toBe('')
})
