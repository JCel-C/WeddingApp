import { expect, test } from 'vitest'
import { resolveDevUrl } from './dev-url'

test('swaps a local address for the computer the app was loaded from', () => {
  expect(resolveDevUrl('http://127.0.0.1:54321', '192.168.1.20:8081')).toBe('http://192.168.1.20:54321')
  expect(resolveDevUrl('http://localhost:54321', '192.168.1.20:8081')).toBe('http://192.168.1.20:54321')
})

test('leaves the address alone without a development computer', () => {
  expect(resolveDevUrl('http://127.0.0.1:54321', undefined)).toBe('http://127.0.0.1:54321')
})

test('never changes a hosted address', () => {
  expect(resolveDevUrl('https://db.example.com', '192.168.1.20:8081')).toBe('https://db.example.com')
})
