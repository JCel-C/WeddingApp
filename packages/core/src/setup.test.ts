import { describe, expect, test } from 'vitest'
import { menuSchema, roomSchema, tableTypeSchema, weddingSchema } from './setup'

describe('rooms', () => {
  const room = { name: 'Hall', widthMm: 10_000, lengthMm: 20_000, maxSeatedGuests: 100 }
  const bar = { label: 'Bar', xMm: 7_000, yMm: 19_000, widthMm: 3_000, lengthMm: 1_000 }

  test('an obstacle may touch the walls but not cross them', () => {
    expect(roomSchema.safeParse({ ...room, obstacles: [bar] }).success).toBe(true)
    expect(roomSchema.safeParse({ ...room, obstacles: [{ ...bar, xMm: 7_001 }] }).success).toBe(false)
    expect(roomSchema.safeParse({ ...room, obstacles: [{ ...bar, yMm: 19_001 }] }).success).toBe(false)
  })
  test('sizes are whole millimetres', () => {
    expect(roomSchema.safeParse({ ...room, widthMm: 10.5, obstacles: [] }).success).toBe(false)
  })
})

test('a round table has one size', () => {
  const table = { name: 'Round', shape: 'round', widthMm: 1800, lengthMm: 1800, seats: 10, quantityOwned: 0 }
  expect(tableTypeSchema.safeParse(table).success).toBe(true)
  expect(tableTypeSchema.safeParse({ ...table, lengthMm: 1900 }).success).toBe(false)
  expect(tableTypeSchema.safeParse({ ...table, shape: 'rectangular', lengthMm: 1900 }).success).toBe(true)
})

test('a menu needs a course, and each course a dish', () => {
  const item = { name: 'Soup', description: '', dietaryTags: ['vegan'] }
  expect(menuSchema.safeParse({ name: 'Menu', courses: [{ name: 'Starter', items: [item] }] }).success).toBe(true)
  expect(menuSchema.safeParse({ name: 'Menu', courses: [] }).success).toBe(false)
  expect(menuSchema.safeParse({ name: 'Menu', courses: [{ name: 'Starter', items: [] }] }).success).toBe(false)
  const unknown = { ...item, dietaryTags: ['nut-safe'] }
  expect(menuSchema.safeParse({ name: 'Menu', courses: [{ name: 'Starter', items: [unknown] }] }).success).toBe(false)
})

test('guests can reply up to the wedding day, but not after it', () => {
  const wedding = { coupleNames: 'A & B', weddingDate: '2027-03-20', roomId: null, menuId: null }
  expect(weddingSchema.safeParse({ ...wedding, rsvpDeadline: '2027-03-20' }).success).toBe(true)
  expect(weddingSchema.safeParse({ ...wedding, rsvpDeadline: '2027-03-21' }).success).toBe(false)
  expect(weddingSchema.safeParse({ ...wedding, weddingDate: '2027-02-30', rsvpDeadline: null }).success).toBe(false)
})
