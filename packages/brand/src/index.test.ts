import { expect, test } from 'vitest'
import { defaultTokens } from './index'

test.each(Object.entries(defaultTokens))('%s is a six-digit hex colour', (_name, value) => {
  expect(value).toMatch(/^#[0-9a-f]{6}$/)
})
