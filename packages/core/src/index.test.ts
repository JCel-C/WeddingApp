import { expect, test } from 'vitest'
import { productName } from './index'

test('has a product name', () => {
  expect(productName).not.toBe('')
})
