import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { admin, makePartner, makeVenue, makeWedding, tokenFor, type TestVenue } from './helpers'

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

const noAnswers = { rsvp: 'pending', meals: {}, dietaryTags: [], allergyText: '' }
const guest = { name: 'X', ageGroup: 'adult', ...noAnswers }
const household = { name: 'X', guests: [guest] }

const card = { message: 'X', startTime: null, address: '', receptionTime: null, receptionAddress: '', dressCode: '', programme: [], note: '' }

async function householdOf(weddingId: string) {
  const { data } = await admin.from('households').select('id, version').eq('wedding_id', weddingId).single().throwOnError()
  return data
}

/** Every route that changes a couple's wedding. */
const routes = (made: Awaited<ReturnType<typeof makeWedding>>, householdId: string) =>
  [
    ['PUT', '/dishes', { itemId: made.risotto, offered: false, confirmedGuests: 99 }],
    ['POST', '/households', { data: household }],
    ['PUT', `/households/${householdId}`, { version: 1, data: household }],
    ['DELETE', `/households/${householdId}`, {}],
    ['POST', '/households/import', { households: [household] }],
    ['PUT', '/layout', { version: 1, tables: [] }],
    ['PUT', '/seats', { guestId: made.guest, from: { tableId: made.guest, seatNumber: 1 }, to: null }],
    ['PUT', '/invitation', { version: 0, data: card }],
    ['POST', '/final', {}],
  ] as const

/** These change no answers, so they still work once a wedding is finalised. */
const otherRoutes = (householdId: string) =>
  [
    ['GET', `/households/${householdId}/link`, {}],
    ['DELETE', `/households/${householdId}/link`, {}],
    ['GET', '/invitation/preview', {}],
    ['GET', '/final', {}],
  ] as const

const snapshot = async (weddingId: string) => {
  const { data } = await admin
    .from('weddings')
    .select('households (display_name, version, guests (name, rsvp)), wedding_menu_items (item_id), invitation_cards (version)')
    .eq('id', weddingId)
    .single()
    .throwOnError()
  return data
}

test('only this couple can change their wedding, and not once it is finalised', async ({ request }) => {
  const made = await makeWedding(venue.id)
  const sameVenue = await makeWedding(venue.id)
  const own = await householdOf(made.wedding)
  const before = await snapshot(made.wedding)
  const [couple, otherCouple, venueAdmin, outsider] = await Promise.all([
    makePartner(venue.id, made.wedding).then((email) => tokenFor(email)),
    makePartner(venue.id, sameVenue.wedding).then((email) => tokenFor(email)),
    tokenFor(venue.admin),
    tokenFor('couple1a@lakeside.example'),
  ])
  const call = (method: string, path: string, data: object, headers: Record<string, string>) =>
    request
      .fetch(`/api/weddings/${made.wedding}${path}`, { method, data: method === 'GET' ? undefined : data, headers })
      .then((response) => response.status())
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  await admin.from('weddings').update({ status: 'finalised' }).eq('id', made.wedding).throwOnError()
  const changes = routes(made, own.id)
  for (const [method, path, body] of [...changes, ...otherRoutes(own.id)]) {
    const what = `${method} ${path}`
    expect(await call(method, path, body, as(otherCouple)), `${what} another couple here`).toBe(404)
    expect(await call(method, path, body, as(outsider)), `${what} another venue’s couple`).toBe(404)
    expect(await call(method, path, body, as(venueAdmin)), `${what} venue admin`).toBe(404)
    expect(await call(method, path, body, as('nonsense')), `${what} no session`).toBe(401)
    expect(await call(method, path, body, { origin: 'https://evil.example' }), `${what} other site`).toBe(403)
    if (changes.some((change) => change[0] === method && change[1] === path)) expect(await call(method, path, body, as(couple)), `${what} finalised`).toBe(409)
  }
  expect(await snapshot(made.wedding)).toEqual(before)
})

test('one wedding cannot touch another’s records through its own routes', async ({ request }) => {
  const made = await makeWedding(venue.id)
  const theirs = await makeWedding(venue.id)
  const target = await householdOf(theirs.wedding)
  const before = await snapshot(theirs.wedding)
  const headers = { Authorization: `Bearer ${await tokenFor(await makePartner(venue.id, made.wedding))}` }
  const call = (method: string, path: string, data: object) =>
    request.fetch(`/api/weddings/${made.wedding}${path}`, { method, data, headers }).then((response) => response.status())

  expect(await call('PUT', `/households/${target.id}`, { version: 1, data: household })).toBe(404)
  expect(await call('DELETE', `/households/${target.id}`, {})).toBe(404)
  expect(await call('DELETE', `/households/${target.id}/link`, {})).toBe(404)
  // The dish is on the other wedding's menu, not this one's.
  expect(await call('PUT', '/dishes', { itemId: theirs.beef, offered: true })).toBe(404)
  // Another household's guest ID becomes a new guest, and theirs stays.
  const own = await householdOf(made.wedding)
  const stolen = { version: own.version, data: { name: 'X', guests: [{ ...guest, id: theirs.guest }] } }
  expect(await call('PUT', `/households/${own.id}`, stolen)).toBe(200)
  expect(await snapshot(theirs.wedding)).toEqual(before)
})

test('a guest who is no longer coming loses their seat and meal choices', async ({ request }) => {
  const made = await makeWedding(venue.id)
  const inWedding = { venue_id: venue.id, wedding_id: made.wedding }
  const { data: type } = await admin
    .from('table_types')
    .insert({ venue_id: venue.id, name: 'T', shape: 'round', width_mm: 900, length_mm: 900, seats: 4, quantity_owned: 2 })
    .select('id')
    .single()
    .throwOnError()
  const table = randomUUID()
  await admin
    .from('layout_tables')
    .insert({ ...inWedding, id: table, table_type_id: type.id, label: '1', x_mm: 0, y_mm: 0 })
    .throwOnError()
  await admin
    .from('seat_assignments')
    .insert({ ...inWedding, guest_id: made.guest, layout_table_id: table, seat_number: 1 })
    .throwOnError()
  const headers = { Authorization: `Bearer ${await tokenFor(await makePartner(venue.id, made.wedding))}` }
  const save = async (rsvp: string) => {
    const { id, version } = await householdOf(made.wedding)
    const data = { name: 'Test family', guests: [{ ...noAnswers, id: made.guest, name: 'Renamed', ageGroup: 'adult', rsvp, meals: { [made.course]: made.beef } }] }
    const response = await request.put(`/api/weddings/${made.wedding}/households/${id}`, { data: { version, data }, headers })
    expect(response.status()).toBe(200)
    const [seats, meals] = await Promise.all([
      admin.from('seat_assignments').select().eq('guest_id', made.guest).throwOnError(),
      admin.from('guest_meal_choices').select().eq('guest_id', made.guest).throwOnError(),
    ])
    return [seats.data.length, meals.data.length]
  }
  expect(await save('attending')).toEqual([1, 1])
  expect(await save('declined')).toEqual([0, 0])
})

test('an import is saved whole or not at all', async ({ request }) => {
  const made = await makeWedding(venue.id)
  const headers = { Authorization: `Bearer ${await tokenFor(await makePartner(venue.id, made.wedding))}` }
  const send = (households: object[]) =>
    request.post(`/api/weddings/${made.wedding}/households/import`, { data: { households }, headers })
  const full = { name: 'Crowd', guests: Array.from({ length: 25 }, () => ({ name: 'X', ageGroup: 'adult' })) }

  // With the guest already there, this would make 1,001.
  const refused = await send(Array.from({ length: 40 }, () => full))
  expect(refused.status()).toBe(409)
  expect(((await refused.json()) as { error: string }).error).toContain('1,000 guests')
  expect((await snapshot(made.wedding)).households).toHaveLength(1)
  expect((await send([full])).status()).toBe(201)
  expect((await snapshot(made.wedding)).households).toHaveLength(2)
})
