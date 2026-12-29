import { expect, test } from 'vitest'
import { hasVenueDetails, sameVenueDetails, toVenueDetails, venueContacts, venueDetailsSchema, venueParts, weddingAddress } from './venue-details'

const empty = toVenueDetails(null)
const read = (change: object) => venueDetailsSchema.safeParse({ ...empty, ...change })

test('every part may be empty', () => {
  expect(venueDetailsSchema.parse(empty)).toEqual(empty)
  expect(hasVenueDetails(empty)).toBe(false)
  expect([venueParts(empty), venueContacts(empty)]).toEqual([[], []])
})

test.each([
  ['www.venue.example', 'https://www.venue.example'],
  ['http://venue.example/a?b=c', 'http://venue.example/a?b=c'],
  [' venue.example ', 'https://venue.example'],
])('website %s becomes %s', (typed, website) => {
  expect(read({ website: typed }).data?.website).toBe(website)
})

test.each([
  { website: 'javascript:alert(1)' }, { website: 'data:text/html,x' }, { website: 'not a site' }, { website: 'https://user@venue.example' },
  { email: 'nobody' }, { phone: 'call me' }, { phone: '- - - - -' }, { about: 'x'.repeat(1501) },
])('refuses %o', (change) => {
  expect(read(change).success).toBe(false)
})

test('a saved part that isn’t safe to show is left out, and the rest stays', () => {
  const details = toVenueDetails({ about: 'Oaks', website: 'javascript:alert(1)', email: 7, later: 'new' })
  expect(details).toEqual({ ...empty, about: 'Oaks' })
  expect(hasVenueDetails(details)).toBe(true)
  expect(sameVenueDetails(details, empty)).toBe(false)
  expect(sameVenueDetails(details, { ...empty, about: 'Oaks' })).toBe(true)
})

test('contacts open the right app, and only filled parts have a title', () => {
  const details = { ...empty, phone: '+27 (21) 555-0100', email: 'hello@venue.example', website: 'https://venue.example/', stay: 'The inn', rules: 'No confetti' }
  expect(venueContacts(details).map(({ text, href }) => [text, href])).toEqual([
    ['+27 (21) 555-0100', 'tel:+27215550100'],
    ['hello@venue.example', 'mailto:hello@venue.example'],
    ['venue.example', 'https://venue.example/'],
  ])
  expect(venueParts(details).map(({ title }) => title)).toEqual(['Places to stay', 'House rules'])
})

test('the couple’s own address comes first', () => {
  expect(weddingAddress({ address: 'The church' }, { address: 'The farm' })).toBe('The church')
  expect(weddingAddress({ address: '' }, { address: 'The farm' })).toBe('The farm')
})
