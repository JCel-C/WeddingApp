import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { admin, makeVenue, makeWedding, tokenFor, type TestVenue } from './helpers'

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

const room = { name: 'X', widthMm: 9000, lengthMm: 9000, maxSeatedGuests: 10, obstacles: [] }
const table = { name: 'X', shape: 'round', widthMm: 900, lengthMm: 900, seats: 4, quantityOwned: 1 }
const menu = { name: 'X', courses: [{ name: 'Main', items: [{ name: 'Y', description: '', dietaryTags: [] }] }] }
const wedding = { coupleNames: 'X', weddingDate: '2030-01-01', roomId: null, menuId: null, rsvpDeadline: null }
const cost = { description: 'X', quantity: 1, unitPriceCents: 100, dueDate: null }
const supply = { name: 'X', category: 'linen', basis: 'guest', amount: 1, per: 1, sparePercent: 0, supplier: '', orderDaysBefore: 1 }
const details = { about: 'X', address: '', phone: '', email: '', website: '', parking: '', accessibility: '', stay: '', rules: '' }
const payment = { id: randomUUID(), amountCents: 1, method: 'cash', paidOn: '2026-01-01', reference: '' }
const branding = { name: 'X', primaryColour: '#000000', accentColour: '#000000', font: 'lora', welcomeText: '' }

/** Every route that changes a venue, and whether staff may use it. */
function routes(existing: Awaited<ReturnType<typeof makeWedding>>, roomId: string, memberId: string) {
  return [
    ['POST', '/rooms', { data: room }, false],
    ['PUT', `/rooms/${roomId}`, { data: room, version: 1 }, false],
    ['DELETE', `/rooms/${roomId}`, {}, false],
    ['POST', '/table-types', { data: table }, false],
    ['PUT', `/table-types/${randomUUID()}`, { data: table }, false],
    ['DELETE', `/table-types/${randomUUID()}`, {}, false],
    ['POST', '/menus', { data: menu }, false],
    ['PUT', `/menus/${existing.menu}`, { data: menu, version: 1, confirmedGuests: 99 }, false],
    ['DELETE', `/menus/${existing.menu}`, {}, false],
    ['POST', '/weddings', { data: wedding }, true],
    ['PUT', `/weddings/${existing.wedding}`, { data: wedding, confirmedGuests: 99 }, true],
    ['POST', `/weddings/${existing.wedding}/reopen`, {}, true],
    ['POST', `/weddings/${existing.wedding}/export`, {}, false],
    ['POST', `/weddings/${existing.wedding}/costs`, { data: cost }, true],
    ['PUT', `/weddings/${existing.wedding}/costs/${randomUUID()}`, { data: cost, version: 1 }, true],
    ['DELETE', `/weddings/${existing.wedding}/costs/${randomUUID()}`, {}, true],
    ['POST', `/weddings/${existing.wedding}/costs/${randomUUID()}/payments`, payment, true],
    ['POST', `/weddings/${existing.wedding}/payments/${randomUUID()}/cancel`, { reason: 'X' }, false],
    ['POST', '/supplies', { data: supply }, false],
    ['PUT', `/supplies/${randomUUID()}`, { data: supply, version: 1 }, false],
    ['DELETE', `/supplies/${randomUUID()}`, {}, false],
    ['POST', `/weddings/${existing.wedding}/supplies`, { data: supply }, true],
    ['POST', `/weddings/${existing.wedding}/supplies/usual`, {}, true],
    ['PUT', `/weddings/${existing.wedding}/supplies/${randomUUID()}`, { data: supply, version: 1 }, true],
    ['PUT', `/weddings/${existing.wedding}/supplies/${randomUUID()}/order`, { version: 1, status: 'to_order', orderedQuantity: null }, true],
    ['DELETE', `/weddings/${existing.wedding}/supplies/${randomUUID()}`, {}, true],
    ['DELETE', `/weddings/${existing.wedding}`, { coupleNames: 'Zola & Kim' }, false],
    ['DELETE', `/invitations/${randomUUID()}`, {}, true],
    ['PUT', '/details', { version: 0, data: details }, false],
    ['POST', '/details/publish', { version: 1 }, false],
    ['PUT', '/branding', branding, false],
    ['PUT', '/branding/images/logo', {}, false],
    ['DELETE', '/branding/images/logo', {}, false],
    ['PUT', '/branding/images/ceremony', {}, false],
    ['DELETE', '/branding/images/reception', {}, false],
    ['DELETE', `/members/${memberId}`, {}, false],
  ] as const
}

test('only this venue’s people reach its routes, and only admins the restricted ones', async ({ request }) => {
  const existing = await makeWedding(venue.id)
  const { data: hall } = await admin
    .from('rooms')
    .insert({ venue_id: venue.id, name: 'Hall', width_mm: 9000, length_mm: 9000, max_seated_guests: 10 })
    .select('id')
    .single()
    .throwOnError()
  const { data: members } = await admin.from('venue_members').select('user_id, role').eq('venue_id', venue.id).throwOnError()
  const adminId = members.find((member) => member.role === 'admin')!.user_id
  const [outsideAdmin, couple, staff] = await Promise.all(
    ['admin@lakeside.example', 'couple1a@rosewood.example', venue.staff].map((email) => tokenFor(email)),
  )
  const call = (method: string, path: string, data: object, headers: Record<string, string>) =>
    request.fetch(`/api/venues/${venue.id}${path}`, { method, data, headers }).then((response) => response.status())

  for (const [method, path, body, staffMay] of routes(existing, hall.id, adminId)) {
    const what = `${method} ${path}`
    expect(await call(method, path, body, { Authorization: `Bearer ${outsideAdmin}` }), `${what} other venue`).toBe(404)
    expect(await call(method, path, body, { Authorization: `Bearer ${couple}` }), `${what} couple`).toBe(404)
    expect(await call(method, path, body, { Authorization: 'Bearer nonsense' }), `${what} no session`).toBe(401)
    expect(await call(method, path, body, { origin: 'https://evil.example' }), `${what} other site`).toBe(403)
    if (!staffMay) {
      expect(await call(method, path, body, { Authorization: `Bearer ${staff}` }), `${what} staff`).toBe(403)
    }
  }
  const after = await admin.from('venues').select('name, rooms (name), menus (name)').eq('id', venue.id).single().throwOnError()
  expect(after.data).toEqual({ name: 'Test Venue', rooms: [{ name: 'Hall' }], menus: [{ name: 'Dinner' }] })
})

test('one venue cannot use or change another venue’s records through its own routes', async ({ request }) => {
  const other = await makeVenue()
  try {
    const theirs = await makeWedding(other.id)
    const headers = { Authorization: `Bearer ${await tokenFor(venue.admin)}` }
    const call = (method: string, path: string, data: object) =>
      request.fetch(`/api/venues/${venue.id}${path}`, { method, data, headers }).then((response) => response.status())

    expect(await call('PUT', `/menus/${theirs.menu}`, { data: menu, version: 1, confirmedGuests: 99 })).toBe(404)
    expect(await call('DELETE', `/menus/${theirs.menu}`, {})).toBe(404)
    expect(await call('PUT', `/weddings/${theirs.wedding}`, { data: wedding, confirmedGuests: 99 })).toBe(404)
    await admin.from('weddings').update({ status: 'finalised' }).eq('id', theirs.wedding).throwOnError()
    expect(await call('POST', `/weddings/${theirs.wedding}/reopen`, {})).toBe(404)
    expect(await call('POST', `/weddings/${theirs.wedding}/export`, {})).toBe(404)
    expect(await call('DELETE', `/weddings/${theirs.wedding}`, { coupleNames: 'Zola & Kim' })).toBe(404)
    expect(await call('POST', '/weddings', { data: { ...wedding, menuId: theirs.menu } })).toBe(404)

    // Another venue's course and dish IDs become new records, and theirs stay.
    const stolen = {
      name: 'X',
      courses: [{ id: theirs.course, name: 'Main', items: [{ ...menu.courses[0]!.items[0]!, id: theirs.beef }] }],
    }
    expect(await call('POST', '/menus', { data: stolen })).toBe(201)
    const { data } = await admin.from('menu_items').select('name, venue_id').eq('id', theirs.beef).single().throwOnError()
    expect(data).toEqual({ name: 'Beef', venue_id: other.id })
  } finally {
    await other.remove()
  }
})

test('numbers a wedding relies on are protected', async ({ request }) => {
  const existing = await makeWedding(venue.id)
  const headers = { Authorization: `Bearer ${await tokenFor(venue.admin)}` }
  const put = (path: string, body: object) =>
    request.put(`/api/venues/${venue.id}${path}`, { data: body, headers }).then((response) => response.status())
  const inWedding = { venue_id: venue.id, wedding_id: existing.wedding }
  const { data: type } = await admin
    .from('table_types')
    .insert({ venue_id: venue.id, name: 'T', shape: 'round', width_mm: 900, length_mm: 900, seats: 4, quantity_owned: 2 })
    .select('id')
    .single()
    .throwOnError()
  const { data: placed } = await admin
    .from('layout_tables')
    .insert(['1', '2'].map((label) => ({ ...inWedding, table_type_id: type.id, label, x_mm: 0, y_mm: 0 })))
    .select('id')
    .throwOnError()
  await admin
    .from('seat_assignments')
    .insert({ ...inWedding, guest_id: existing.guest, layout_table_id: placed[0]!.id, seat_number: 3 })
    .throwOnError()

  expect(await put(`/table-types/${type.id}`, { data: { ...table, quantityOwned: 1 } })).toBe(409)
  expect(await put(`/table-types/${type.id}`, { data: { ...table, quantityOwned: 2, seats: 2 } })).toBe(409)
  expect(await put(`/table-types/${type.id}`, { data: { ...table, quantityOwned: 2, seats: 3 } })).toBe(200)

  await admin.from('weddings').update({ status: 'finalised' }).eq('id', existing.wedding).throwOnError()
  expect(await put(`/weddings/${existing.wedding}`, { data: wedding, confirmedGuests: 99 })).toBe(409)
  expect(await put(`/menus/${existing.menu}`, { data: menu, version: 1, confirmedGuests: 99 })).toBe(409)
})

test('a venue always keeps an admin', async ({ request }) => {
  const { data } = await admin
    .from('venue_members')
    .select('user_id')
    .eq('venue_id', venue.id)
    .eq('role', 'admin')
    .single()
    .throwOnError()
  const response = await request.delete(`/api/venues/${venue.id}/members/${data.user_id}`, {
    headers: { Authorization: `Bearer ${await tokenFor(venue.admin)}` },
  })
  expect(response.status()).toBe(409)
})
