import { randomUUID } from 'node:crypto'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@repo/database/types'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const mailpit = process.env.MAILPIT_URL!
export const seededPassword = 'local-password-only'

/** For arranging and checking data, never for what a test is proving. */
export const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })

export const newAddress = (name: string) => `${name}-${randomUUID()}@example.com`

export async function signIn(page: Page, email: string, password = seededPassword) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** An access token, which is how the mobile app calls the API. */
export async function tokenFor(email: string, password = seededPassword) {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session.access_token
}

export async function postAs(request: APIRequestContext, token: string, data: object) {
  return request.post('/api/invitations', { data, headers: { Authorization: `Bearer ${token}` } })
}

export async function venue(slug: string) {
  const { data } = await admin
    .from('venues')
    .select('id, name, weddings (id, couple_names, wedding_date)')
    .eq('slug', slug)
    .single()
    .throwOnError()
  const [first, second] = data.weddings.sort((a, b) => a.wedding_date.localeCompare(b.wedding_date))
  if (!first || !second) throw new Error('Seed data is missing. Run "pnpm db:reset".')
  return { ...data, first, second }
}

/** The path of the newest invitation link sent to an address. */
export async function emailedLink(request: APIRequestContext, address: string): Promise<string> {
  let path = ''
  await expect(async () => {
    const found = await request.get(`${mailpit}/api/v1/search`, { params: { query: `to:"${address}"` } })
    const { messages } = (await found.json()) as { messages: { ID: string }[] }
    const message = await request.get(`${mailpit}/api/v1/message/${messages[0]!.ID}`)
    const { Text } = (await message.json()) as { Text: string }
    path = Text.match(/\/invite\/[A-Za-z0-9_-]{43}/)![0]
  }).toPass({ timeout: 10_000 })
  return path
}

export async function inviteCouple(request: APIRequestContext, address: string, weddingId: string) {
  const token = await tokenFor('staff@rosewood.example')
  const response = await postAs(request, token, { kind: 'couple', weddingId, email: address })
  expect(response.status()).toBe(201)
  return emailedLink(request, address)
}

/** A venue of its own for one test, with an admin and a staff member. */
export async function makeVenue() {
  const slug = `test-${randomUUID()}`
  const id = (
    await admin.rpc('create_venue', { p_name: 'Test Venue', p_slug: slug, p_time_zone: 'Africa/Johannesburg' }).throwOnError()
  ).data!
  const people = { admin: newAddress('admin'), staff: newAddress('staff') }
  const userIds: string[] = []
  for (const role of ['admin', 'staff'] as const) {
    const { data, error } = await admin.auth.admin.createUser({
      email: people[role],
      password: seededPassword,
      email_confirm: true,
    })
    if (error) throw error
    userIds.push(data.user.id)
    await admin.from('venue_members').insert({ venue_id: id, user_id: data.user.id, role }).throwOnError()
  }

  async function remove() {
    // Weddings first, because they hold on to rooms, menus and tables.
    await admin.from('weddings').delete().eq('venue_id', id).throwOnError()
    const { data: files } = await admin.storage.from('venue-assets').list(id)
    if (files?.length) await admin.storage.from('venue-assets').remove(files.map((file) => `${id}/${file.name}`))
    await admin.from('venues').delete().eq('id', id).throwOnError()
    for (const userId of userIds) await admin.auth.admin.deleteUser(userId)
  }
  return { id, slug, ...people, home: `/venue/${slug}`, remove }
}
export type TestVenue = Awaited<ReturnType<typeof makeVenue>>

/** A wedding whose only guest chose the dish "Beef" from a menu with "Beef" and "Risotto". */
export async function makeWedding(venueId: string) {
  const id = randomUUID
  const [menu, course, beef, risotto, wedding, household, guest] = Array.from({ length: 7 }, id) as [
    string, string, string, string, string, string, string,
  ]
  const inVenue = { venue_id: venueId }
  const inWedding = { ...inVenue, wedding_id: wedding }
  await admin.from('menus').insert({ ...inVenue, id: menu, name: 'Dinner' }).throwOnError()
  await admin.from('menu_courses').insert({ ...inVenue, id: course, menu_id: menu, name: 'Main', position: 0 }).throwOnError()
  await admin
    .from('menu_items')
    .insert([
      { ...inVenue, id: beef, menu_id: menu, course_id: course, name: 'Beef', position: 0 },
      { ...inVenue, id: risotto, menu_id: menu, course_id: course, name: 'Risotto', position: 1 },
    ])
    .throwOnError()
  await admin
    .from('weddings')
    .insert({ ...inVenue, id: wedding, couple_names: 'Zola & Kim', wedding_date: '2030-05-04', menu_id: menu })
    .throwOnError()
  await admin
    .from('wedding_menu_items')
    .insert([beef, risotto].map((item_id) => ({ ...inWedding, course_id: course, item_id })))
    .throwOnError()
  await admin.from('households').insert({ ...inWedding, id: household, display_name: 'Test family' }).throwOnError()
  await admin
    .from('guests')
    .insert({ ...inWedding, id: guest, household_id: household, name: 'Test guest', rsvp: 'attending' })
    .throwOnError()
  await admin
    .from('guest_meal_choices')
    .insert({ ...inWedding, guest_id: guest, course_id: course, item_id: beef })
    .throwOnError()
  return { menu, course, beef, risotto, wedding, guest }
}

/** Gives a wedding a room of 12 by 20 metres, and the venue two kinds of tables. */
export async function makeRoom(venueId: string, weddingId: string, seats = 100) {
  const [room, round, long] = [randomUUID(), randomUUID(), randomUUID()]
  const inVenue = { venue_id: venueId }
  await admin
    .from('rooms')
    .insert({ ...inVenue, id: room, name: 'Hall', width_mm: 12_000, length_mm: 20_000, max_seated_guests: seats })
    .throwOnError()
  await admin
    .from('room_obstacles')
    .insert({ ...inVenue, room_id: room, label: 'Bar', x_mm: 0, y_mm: 0, width_mm: 3000, length_mm: 1000 })
    .throwOnError()
  await admin
    .from('table_types')
    .insert([
      { ...inVenue, id: round, name: 'Round', shape: 'round', width_mm: 1800, length_mm: 1800, seats: 10, quantity_owned: 14 },
      { ...inVenue, id: long, name: 'Long', shape: 'rectangular', width_mm: 900, length_mm: 2400, seats: 8, quantity_owned: 6 },
    ])
    .throwOnError()
  await admin.from('weddings').update({ room_id: room }).eq('id', weddingId).throwOnError()
  return { room, round, long }
}

/** Places tables without checking any rule, and returns their IDs by name. */
export async function placeTables(
  venueId: string,
  weddingId: string,
  tables: { type: string; label: string; x: number; y: number }[],
) {
  const { data } = await admin
    .from('layout_tables')
    .insert(
      tables.map(({ type, label, x, y }) => ({
        venue_id: venueId, wedding_id: weddingId, table_type_id: type, label, x_mm: x, y_mm: y,
      })),
    )
    .select('id, label')
    .throwOnError()
  return Object.fromEntries(data.map(({ id, label }) => [label, id])) as Record<string, string>
}

/** An account for one partner of a wedding. The clean-up step removes it. */
export async function makePartner(venueId: string, weddingId: string) {
  const email = newAddress('couple')
  const { data, error } = await admin.auth.admin.createUser({ email, password: seededPassword, email_confirm: true })
  if (error) throw error
  await admin
    .from('wedding_members')
    .insert({ venue_id: venueId, wedding_id: weddingId, user_id: data.user.id })
    .throwOnError()
  return email
}

/** The household's guest link, as the couple's app gets it. */
export async function guestLink(request: APIRequestContext, weddingId: string, partner: string) {
  const { data } = await admin.from('households').select('id').eq('wedding_id', weddingId).single().throwOnError()
  const response = await request.get(`/api/weddings/${weddingId}/households/${data.id}/link`, {
    headers: { Authorization: `Bearer ${await tokenFor(partner)}` },
  })
  return { householdId: data.id, path: ((await response.json()) as { path: string }).path }
}

/** Adds guests who are coming to the wedding's household, and returns their IDs by name. */
export async function addGuests(
  venueId: string,
  weddingId: string,
  guests: { name: string; age_group?: string; rsvp?: string; dietary_tags?: string[]; allergy_text?: string }[],
) {
  const { data: household } = await admin.from('households').select('id').eq('wedding_id', weddingId).single().throwOnError()
  const { data } = await admin
    .from('guests')
    .insert(
      guests.map((guest, index) => ({
        venue_id: venueId, wedding_id: weddingId, household_id: household.id, rsvp: 'attending', position: index + 1,
        age_group: 'adult', dietary_tags: [] as string[], allergy_text: '', ...guest,
      })),
    )
    .select('id, name')
    .throwOnError()
  return Object.fromEntries(data.map(({ id, name }) => [name, id])) as Record<string, string>
}

/** Gives guests a dish and a seat, without checking any rule. */
export async function settle(
  venueId: string,
  made: { wedding: string; course: string },
  guests: { id: string; dish?: string; table?: string; seat?: number }[],
) {
  const inWedding = { venue_id: venueId, wedding_id: made.wedding }
  const meals = guests.flatMap(({ id, dish }) => (dish ? [{ ...inWedding, guest_id: id, course_id: made.course, item_id: dish }] : []))
  const seats = guests.flatMap(({ id, table, seat }) =>
    table && seat ? [{ ...inWedding, guest_id: id, layout_table_id: table, seat_number: seat }] : [],
  )
  if (meals.length) await admin.from('guest_meal_choices').insert(meals).throwOnError()
  if (seats.length) await admin.from('seat_assignments').insert(seats).throwOnError()
}
