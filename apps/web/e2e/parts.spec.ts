import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import {
  admin, guestLink, makePartner, makeRoom, makeVenue, makeWedding, placeTables, seededPassword, settle, signIn, tokenFor, type TestVenue,
} from './helpers'

const phone = 'http://localhost:3102'
test.use({
  viewport: { width: 320, height: 640 },
  contextOptions: { reducedMotion: 'reduce' },
  // As in couple-app.spec.ts: a phone lets an app call any server.
  launchOptions: { args: ['--disable-web-security'] },
})

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
  await admin.from('venue_details').upsert({ venue_id: venue.id, details: { address: '9 Farm Road', parking: 'By the barn' } }).throwOnError()
})
test.afterEach(() => venue.remove())

const card = {
  message: '', startTime: '14:00', address: '1 Church Street', receptionTime: '18:00', receptionAddress: '', dressCode: '', note: '',
  programme: [
    { time: '14:00', title: 'Vows', part: 'ceremony' },
    { time: '15:00', title: 'Photos', part: 'both' },
    { time: '19:00', title: 'Dinner', part: 'reception' },
  ],
}
async function write(request: APIRequestContext) {
  const headers = { Authorization: `Bearer ${await tokenFor(partner)}` }
  const saved = await request.put(`/api/weddings/${made.wedding}/invitation`, { headers, data: { version: 0, data: card } })
  expect(saved.status()).toBe(200)
  return headers
}
const invite = (invited_to: string) =>
  admin.from('households').update({ invited_to }).eq('wedding_id', made.wedding).throwOnError()
const seatGuest = async () => {
  const { round } = await makeRoom(venue.id, made.wedding)
  const tables = await placeTables(venue.id, made.wedding, [{ type: round, label: 'Table 1', x: 3000, y: 5000 }])
  await settle(venue.id, made, [{ id: made.guest, table: tables['Table 1'], seat: 1 }])
  await admin.from('guests').update({ dietary_tags: ['vegan'], allergy_text: 'Nuts' }).eq('id', made.guest).throwOnError()
  return tables['Table 1']!
}
const answers = async () => {
  const { data } = await admin
    .from('guests')
    .select('rsvp, dietary_tags, allergy_text, guest_meal_choices (item_id), seat_assignments (seat_number)')
    .eq('id', made.guest)
    .single()
    .throwOnError()
  return data
}
const nothing = { rsvp: 'attending', dietary_tags: [], allergy_text: '', guest_meal_choices: [] }

test('each household sees only the part it is invited to', async ({ page, request }) => {
  await write(request)
  const { path } = await guestLink(request, made.wedding, partner)
  const day = page.getByRole('region', { name: 'The day' })
  const check = async (state: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
  }

  await page.goto(path)
  await expect(day.getByRole('heading')).toHaveText(['Ceremony', 'Reception', 'Programme'])
  await expect(day.getByRole('listitem')).toHaveText(['14:00Vows', '15:00Photos', '19:00Dinner'])
  await expect(day.getByRole('link', { name: 'Open in Maps: Ceremony' })).toHaveAttribute('href', /Church/)
  await expect(day.getByRole('link', { name: 'Open in Maps: Reception' })).toHaveAttribute('href', /Farm/)
  await check('both')

  await invite('reception')
  await page.goto(path)
  await expect(page.getByText('The wedding reception of')).toBeVisible()
  await expect(day.getByText('18:00 on Saturday')).toBeVisible()
  await expect(day.getByRole('listitem')).toHaveText(['15:00Photos', '19:00Dinner'])
  // Not even in the page's code.
  for (const secret of ['Vows', '14:00', 'Church Street', 'eremony']) expect(await page.content(), secret).not.toContain(secret)
  expect(await (await request.get(`${path}/calendar`)).text()).toContain('T180000')
  await check('reception')

  await invite('ceremony')
  await page.goto(path)
  await expect(page.getByText('The wedding ceremony of')).toBeVisible()
  await expect(day.getByText('14:00 on Saturday')).toBeVisible()
  await expect(day.getByRole('listitem')).toHaveText(['14:00Vows', '15:00Photos'])
  for (const secret of ['Dinner', '18:00', 'Farm Road', 'barn', 'eception', 'Beef']) expect(await page.content(), secret).not.toContain(secret)
  const file = (await (await request.get(`${path}/calendar`)).text()).replaceAll('\r\n ', '')
  expect(file).toContain('T140000')
  expect(file).toContain('LOCATION:1 Church Street\r\n')
  await check('ceremony')
})

test('a ceremony guest replies without a meal, and gets no meal, seat or dietary details', async ({ page, request }) => {
  const headers = await write(request)
  const table = await seatGuest()
  expect((await answers()).seat_assignments).not.toBeNull()

  await invite('ceremony')
  expect(await answers()).toMatchObject(nothing)
  const { count } = await admin.from('seat_assignments').select('*', { count: 'exact', head: true }).eq('guest_id', made.guest)
  expect(count).toBe(0)

  const { path } = await guestLink(request, made.wedding, partner)
  await page.goto(path)
  await page.getByRole('radio', { name: 'Yes' }).check()
  await expect(page.getByRole('radio')).toHaveCount(2)
  await expect(page.getByText('Dietary needs')).toHaveCount(0)
  await page.getByRole('button', { name: 'Send reply' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you. Your reply is saved.' })).toBeVisible()

  // Answers sent another way are not kept either.
  const { data } = await admin.from('households').select('id, version').eq('wedding_id', made.wedding).single().throwOnError()
  const sent = await request.post('/api/replies', {
    data: { token: path.split('/').at(-1), version: data.version, guests: [{ id: made.guest, rsvp: 'attending', meals: {}, dietaryTags: ['vegan'], allergyText: 'Nuts' }] },
  })
  expect(sent.status()).toBe(200)
  expect(await answers()).toMatchObject(nothing)

  const seat = await request.put(`/api/weddings/${made.wedding}/seats`, {
    headers, data: { guestId: made.guest, from: null, to: { tableId: table, seatNumber: 1 } },
  })
  expect(seat.status()).toBe(409)
  expect(((await seat.json()) as { error: string }).error).toContain('ceremony only')
  // The database refuses too.
  const { data: member } = await admin.from('wedding_members').select('user_id').eq('wedding_id', made.wedding).single().throwOnError()
  const direct = await admin.rpc('assign_seat', {
    p_wedding_id: made.wedding, p_actor_id: member.user_id, p_guest_id: made.guest,
    p_from_table: null as unknown as string, p_from_seat: null as unknown as number, p_to_table: table, p_to_seat: 1,
  })
  expect(direct.error?.code).toBe('UE409')

  // An app from before this existed doesn't say, and then nothing changes.
  const { data: now } = await admin.from('households').select('version').eq('id', data.id).single().throwOnError()
  const guest = { id: made.guest, name: 'Test guest', ageGroup: 'adult', rsvp: 'attending', meals: {}, dietaryTags: [], allergyText: '' }
  const saved = await request.put(`/api/weddings/${made.wedding}/households/${data.id}`, {
    headers, data: { version: now.version, data: { name: 'Test family', guests: [guest] } },
  })
  expect(saved.status()).toBe(200)
  expect((await admin.from('households').select('invited_to').eq('id', data.id).single()).data).toEqual({ invited_to: 'ceremony' })
})

test('the venue counts reception guests for the kitchen, and the ceremony apart', async ({ page, request }) => {
  const headers = await write(request)
  const guest = (name: string) => ({ name, ageGroup: 'adult', rsvp: 'attending', meals: {}, dietaryTags: [], allergyText: '' })
  const added = await request.post(`/api/weddings/${made.wedding}/households`, {
    headers, data: { data: { name: 'Choir', invitedTo: 'ceremony', guests: [guest('Ann'), guest('Bea')] } },
  })
  expect(added.status()).toBe(201)
  await signIn(page, venue.staff)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.goto(`${venue.home}/weddings/${made.wedding}`)
  await expect(page.getByText('At the reception', { exact: true }).first().locator('..')).toHaveText(/1/)
  await expect(page.getByRole('row', { name: 'At the ceremony' })).toHaveText('At the ceremony303')
  await expect(page.getByRole('row', { name: 'At the reception' })).toHaveText('At the reception101')
  await expect(page.getByRole('row', { name: 'Total for Main' })).toHaveText('Total for Main101')
  await expect(page.getByRole('row', { name: 'No choice yet' })).toHaveCount(0)
  await page.goto(`${venue.home}/weddings/${made.wedding}/supplies`)
  await expect(page.getByText('1 guest coming to the reception')).toBeVisible()
})

test.describe('in the couple’s app', () => {
  test.use({ viewport: { width: 360, height: 640 } })
  const scan = async (page: Page, state: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
  }

  test('the couple chooses who comes to what, and previews each invitation', async ({ page, context }) => {
    test.slow()
    await seatGuest()
    await page.goto(phone)
    await page.getByLabel('Email').fill(partner)
    await page.getByLabel('Password').fill(seededPassword)
    await page.getByRole('button', { name: 'Sign in' }).click()

    await page.getByRole('button', { name: /^Invitation\./ }).click()
    await page.getByLabel('Start time').fill('2pm')
    await page.getByLabel('Address', { exact: true }).fill('1 Church Street')
    await page.getByLabel('Reception time').fill('6pm')
    await page.getByRole('button', { name: 'Add to the programme' }).click()
    await page.getByLabel('Time 1').fill('19:00')
    await page.getByLabel('What happens 1').fill('Dinner')
    await page.getByRole('radiogroup', { name: 'Line 1 is for' }).getByRole('radio', { name: 'Reception' }).click()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Saved. Your guests see it')).toBeVisible()
    await scan(page, 'invitation')
    for (const [who, dinner] of [['Ceremony only', 0], ['Reception only', 1]] as const) {
      await page.getByRole('radiogroup', { name: 'See it as someone invited to' }).getByRole('radio', { name: who }).click()
      const opened = context.waitForEvent('page')
      await page.getByRole('button', { name: 'See it as a guest' }).click()
      const preview = await opened
      await expect(preview.getByRole('heading', { name: 'This is a preview' })).toBeVisible()
      await expect(preview.getByText('Dinner')).toHaveCount(dinner)
      await preview.close()
    }
    await page.goto(phone)

    await page.getByRole('button', { name: /^(Guests|Replies)\b/ }).click()
    await page.getByRole('button', { name: /^Test family/ }).click()
    await page.getByRole('radiogroup', { name: 'Invited to' }).getByRole('radio', { name: 'Ceremony only' }).click()
    await expect(page.getByText('Saving this clears their meal choices, dietary details and seats.')).toBeVisible()
    await expect(page.getByRole('radiogroup', { name: 'Guest 1 Main' })).toHaveCount(0)
    await scan(page, 'household')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('button', { name: 'Test family. Ceremony only. Test guest, Coming' })).toBeVisible()
    expect(await answers()).toMatchObject(nothing)

    await page.getByRole('button', { name: 'Paste a list' }).click()
    await page.getByLabel('Guest list').fill('Eve, Finn')
    await page.getByRole('button', { name: 'Check the list' }).click()
    await page.getByRole('radio', { name: 'Reception only' }).click()
    await page.getByRole('button', { name: 'Add 2 guests' }).click()
    await expect(page.getByRole('button', { name: /^Eve & Finn\. Reception only\./ })).toBeVisible()
  })
})
