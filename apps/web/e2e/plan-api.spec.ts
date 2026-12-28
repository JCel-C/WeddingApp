import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { admin, makePartner, makeRoom, makeVenue, makeWedding, placeTables, tokenFor, type TestVenue } from './helpers'

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let types: Awaited<ReturnType<typeof makeRoom>>
let put: (path: 'layout' | 'seats', data: object) => Promise<{ status: number; body: { error?: string; confirm?: object } }>
test.beforeEach(async ({ request }) => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  types = await makeRoom(venue.id, made.wedding, 30)
  const headers = { Authorization: `Bearer ${await tokenFor(await makePartner(venue.id, made.wedding))}` }
  put = async (path, data) => {
    const response = await request.put(`/api/weddings/${made.wedding}/${path}`, { data, headers })
    return { status: response.status(), body: await response.json() }
  }
})
test.afterEach(() => venue.remove())

const stored = async (weddingId = made.wedding) => {
  const { data } = await admin
    .from('weddings')
    .select('layout_version, layout_tables (id, label, x_mm, y_mm, rotation_degrees)')
    .eq('id', weddingId)
    .order('label', { referencedTable: 'layout_tables' })
    .single()
    .throwOnError()
  const seats = await admin.from('seat_assignments').select('guest_id, layout_table_id, seat_number').eq('wedding_id', weddingId).throwOnError()
  return { ...data, seat_assignments: seats.data }
}
const at = (tableTypeId: string, label: string, xMm: number, yMm: number, rotationDegrees = 0) => ({
  tableTypeId, label, xMm, yMm, rotationDegrees,
})
/** Guests in the test household. */
const addGuests = async (count: number, rsvp = 'attending') => {
  const household = (await admin.from('guests').select('household_id').eq('id', made.guest).single().throwOnError()).data
  const rows = Array.from({ length: count }, (_, index) => ({
    id: randomUUID(), venue_id: venue.id, wedding_id: made.wedding, household_id: household.household_id, name: `Guest ${index}`, rsvp,
  }))
  await admin.from('guests').insert(rows).throwOnError()
  return rows.map((row) => row.id)
}

test('a plan that breaks any rule is refused, whatever sends it', async () => {
  const { round, long } = types
  await placeTables(venue.id, made.wedding, [{ type: round, label: 'Table 1', x: 5000, y: 5000 }])
  const before = await stored()
  await admin.from('table_types').update({ quantity_owned: 2 }).eq('id', long).throwOnError()
  const refused: [string, object[]][] = [
    ['doesn’t fit inside the room', [at(round, 'A', 899, 5000)]],
    ['doesn’t fit inside the room', [at(long, 'A', 500, 5000, 90)]],
    ['A overlaps B', [at(round, 'A', 5000, 5000), at(long, 'B', 6200, 5000)]],
    ['A overlaps “Bar”', [at(round, 'A', 2000, 1500)]],
    ['Your venue owns 2', [at(long, 'A', 2000, 5000), at(long, 'B', 4000, 5000), at(long, 'C', 6000, 5000)]],
    ['seats at most 30', [2000, 4000, 6000, 8000].map((x) => at(round, `T${x}`, x, 9000))],
    ['Two tables are called A', [at(round, 'A', 2000, 9000), at(round, 'A', 6000, 9000)]],
    ['no longer has the kind of table', [at(randomUUID(), 'A', 5000, 5000)]],
  ]
  for (const [reason, tables] of refused) {
    const { status, body } = await put('layout', { version: 1, tables })
    expect(status, reason).toBe(409)
    expect(body.error).toContain(reason)
  }
  expect((await put('layout', { version: 1, tables: [at(round, '', 5000, 5000)] })).status).toBe(400)
  expect((await put('layout', { version: 1, tables: [at(round, 'A', 5000.5, 5000)] })).status).toBe(400)
  await admin.from('weddings').update({ room_id: null }).eq('id', made.wedding).throwOnError()
  expect((await put('layout', { version: 1, tables: [at(round, 'A', 5000, 5000)] })).body.error).toContain('hasn’t chosen your room')
  expect(await stored()).toEqual(before)
})

test('saving keeps, moves, renames, adds and removes tables', async () => {
  const { round, long } = types
  const ids = await placeTables(venue.id, made.wedding, [
    { type: round, label: 'A', x: 5000, y: 5000 },
    { type: round, label: 'B', x: 5000, y: 9000 },
    { type: long, label: 'C', x: 9000, y: 9000 },
  ])
  // A and B swap names, C goes, and a new table takes its name.
  const tables = [
    { ...at(round, 'B', 4000, 5000), id: ids.A },
    { ...at(round, 'A', 5000, 9000), id: ids.B },
    at(long, 'C', 9000, 15_000, 45),
  ]
  expect((await put('layout', { version: 1, tables })).status).toBe(200)
  const after = await stored()
  expect(after.layout_version).toBe(2)
  expect(after.layout_tables).toEqual([
    { id: ids.B, label: 'A', x_mm: 5000, y_mm: 9000, rotation_degrees: 0 },
    { id: ids.A, label: 'B', x_mm: 4000, y_mm: 5000, rotation_degrees: 0 },
    { id: expect.not.stringMatching(ids.C!), label: 'C', x_mm: 9000, y_mm: 15_000, rotation_degrees: 45 },
  ])
  // An older plan, a table from elsewhere, and a table that changes kind are refused.
  expect((await put('layout', { version: 1, tables })).body.error).toContain('has changed since you opened it')
  const theirs = await makeWedding(venue.id)
  const other = await placeTables(venue.id, theirs.wedding, [{ type: round, label: 'Z', x: 5000, y: 5000 }])
  expect((await put('layout', { version: 2, tables: [{ ...at(round, 'Z', 9000, 5000), id: other.Z }] })).status).toBe(409)
  expect((await put('layout', { version: 2, tables: [{ ...at(long, 'A', 9000, 5000), id: ids.A }] })).status).toBe(409)
  expect(await stored()).toEqual(after)
  expect((await stored(theirs.wedding)).layout_tables).toHaveLength(1)
})

test('two saves at the same moment: one wins, and the other is refused', async () => {
  const saves = await Promise.all(
    [4000, 6000, 8000].map((x) => put('layout', { version: 1, tables: [at(types.round, 'A', x, 5000)] })),
  )
  expect(saves.map(({ status }) => status).sort()).toEqual([200, 409, 409])
  expect(await stored()).toMatchObject({ layout_version: 2, layout_tables: [{ label: 'A' }] })
})

test('a room or table that the venue changes during a save stops it', async () => {
  const { data: rules } = await admin.rpc('layout_rules', { p_wedding_id: made.wedding }).throwOnError()
  const save = () =>
    admin.rpc('save_layout', {
      p_wedding_id: made.wedding, p_actor_id: randomUUID(), p_version: 1, p_rules: rules!, p_confirmed_guests: 0,
      p_tables: [at(types.round, 'A', 11_000, 5000)],
    })
  await admin.from('rooms').update({ width_mm: 6000 }).eq('id', types.room).throwOnError()
  expect((await save()).error).toMatchObject({ code: 'UE409', message: expect.stringContaining('has just changed') })
  await admin.from('rooms').update({ width_mm: 12_000 }).eq('id', types.room).throwOnError()
  await admin.from('table_types').update({ width_mm: 3000, length_mm: 3000 }).eq('id', types.round).throwOnError()
  expect((await save()).error?.code).toBe('UE409')
  await admin.from('table_types').update({ width_mm: 1800, length_mm: 1800 }).eq('id', types.round).throwOnError()
  expect((await save()).error).toBeNull()
})

test('a guest has one seat, a seat has one guest, and only guests who are coming sit', async () => {
  const { A, B } = await placeTables(venue.id, made.wedding, [
    { type: types.round, label: 'A', x: 5000, y: 5000 },
    { type: types.long, label: 'B', x: 9000, y: 5000 },
  ])
  const seat = (tableId: string | undefined, seatNumber: number) => ({ tableId, seatNumber })
  const [pending] = await addGuests(1, 'pending')
  const [declined] = await addGuests(1, 'declined')
  const [second] = await addGuests(1)
  const theirs = await makeWedding(venue.id)
  const { Z } = await placeTables(venue.id, theirs.wedding, [{ type: types.round, label: 'Z', x: 5000, y: 5000 }])

  expect((await put('seats', { guestId: made.guest, from: null, to: seat(A, 1) })).status).toBe(200)
  const before = await stored()
  const refused: [string, object][] = [
    ['Someone already has that seat', { guestId: second, from: null, to: seat(A, 1) }],
    ['Only guests who are coming', { guestId: pending, from: null, to: seat(A, 2) }],
    ['Only guests who are coming', { guestId: declined, from: null, to: seat(A, 2) }],
    ['doesn’t have that seat', { guestId: second, from: null, to: seat(B, 9) }],
    // The partner still sees this guest without a seat, or somewhere else.
    ['seat has just changed', { guestId: made.guest, from: null, to: seat(B, 1) }],
    ['seat has just changed', { guestId: made.guest, from: seat(B, 2), to: null }],
    ['no longer in your room plan', { guestId: second, from: null, to: seat(Z, 1) }],
    ['no longer on your list', { guestId: theirs.guest, from: null, to: seat(A, 2) }],
    ['no longer on your list', { guestId: theirs.guest, from: seat(A, 2), to: null }],
  ]
  for (const [reason, body] of refused) {
    const result = await put('seats', body)
    expect(result.body.error, JSON.stringify(body)).toContain(reason)
    expect([404, 409]).toContain(result.status)
  }
  expect(await stored()).toEqual(before)

  // Moving, then leaving the table.
  expect((await put('seats', { guestId: made.guest, from: seat(A, 1), to: seat(B, 8) })).status).toBe(200)
  expect((await stored()).seat_assignments).toEqual([{ guest_id: made.guest, layout_table_id: B, seat_number: 8 }])
  expect((await put('seats', { guestId: made.guest, from: seat(B, 8), to: null })).status).toBe(200)
  expect((await stored()).seat_assignments).toEqual([])

  // Several guests for one seat at the same moment: exactly one gets it.
  const crowd = await addGuests(5)
  const results = await Promise.all(crowd.map((guestId) => put('seats', { guestId, from: null, to: seat(A, 3) })))
  expect(results.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409, 409])
  expect((await stored()).seat_assignments).toHaveLength(1)
})

test('removing a table with seated guests asks first', async () => {
  const { A } = await placeTables(venue.id, made.wedding, [{ type: types.round, label: 'A', x: 5000, y: 5000 }])
  await put('seats', { guestId: made.guest, from: null, to: { tableId: A, seatNumber: 1 } })
  const before = await stored()
  expect(await put('layout', { version: 1, tables: [] })).toMatchObject({ status: 409, body: { confirm: { guests: 1 } } })
  // Someone else sat down after the warning.
  const [late] = await addGuests(1)
  await put('seats', { guestId: late, from: null, to: { tableId: A, seatNumber: 2 } })
  expect(await put('layout', { version: 1, confirmedGuests: 1, tables: [] })).toMatchObject({ status: 409, body: { confirm: { guests: 2 } } })
  expect((await stored()).layout_tables).toEqual(before.layout_tables)
  expect((await put('layout', { version: 1, confirmedGuests: 2, tables: [] })).status).toBe(200)
  expect(await stored()).toEqual({ layout_version: 2, layout_tables: [], seat_assignments: [] })
})
