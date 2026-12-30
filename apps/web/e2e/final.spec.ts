import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import {
  addGuests, admin, guestLink, makePartner, makeRoom, makeVenue, makeWedding, placeTables, seededPassword, settle, signIn, tokenFor,
  type TestVenue,
} from './helpers'

const app = 'http://localhost:3102'
// The couple's app runs in a browser here, which a real phone app does not.
test.use({ launchOptions: { args: ['--disable-web-security'] } })
test.describe.configure({ mode: 'parallel' })

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
let types: Awaited<ReturnType<typeof makeRoom>>
let table: string
/** Ready to submit: one guest, who eats beef in seat 1 of Table 1. */
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
  types = await makeRoom(venue.id, made.wedding)
  table = (await placeTables(venue.id, made.wedding, [{ type: types.round, label: 'Table 1', x: 5000, y: 5000 }]))['Table 1']!
  await settle(venue.id, made, [{ id: made.guest, table, seat: 1 }])
})
test.afterEach(() => venue.remove())

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
async function submit(request: APIRequestContext) {
  const response = await request.post(`/api/weddings/${made.wedding}/final`, { headers: { Authorization: `Bearer ${await tokenFor(partner)}` } })
  return { status: response.status(), body: (await response.json()) as { version?: number; error?: string; problems?: { kind: string; items: string[] }[] } }
}
async function reopen(request: APIRequestContext) {
  const response = await request.post(`/api/venues/${venue.id}/weddings/${made.wedding}/reopen`, {
    headers: { Authorization: `Bearer ${await tokenFor(venue.staff)}` },
  })
  return response.status()
}
const versions = async () =>
  (await admin.from('final_versions').select('*').eq('wedding_id', made.wedding).order('version_number').throwOnError()).data
const status = async () => (await admin.from('weddings').select('status').eq('id', made.wedding).single().throwOnError()).data.status
async function openApp(page: Page) {
  await page.goto(app)
  await page.getByLabel('Email').fill(partner)
  await page.getByLabel('Password').fill(seededPassword)
  await button(page, 'Sign in').click()
}
/** Signs in to the console, and waits until that has finished. */
async function openConsole(page: Page, email: string) {
  await signIn(page, email)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}
const weddingPage = () => `${venue.home}/weddings/${made.wedding}`

test('submitting is blocked for every case in rule 9, with names', async ({ request }) => {
  const guests = await addGuests(venue.id, made.wedding, [
    { name: 'Pat Pending', rsvp: 'pending' }, { name: 'Sam Seatless' }, { name: 'Mo Mealless' }, { name: 'Ann Absent', rsvp: 'declined' },
  ])
  await settle(venue.id, made, [{ id: guests['Sam Seatless']!, dish: made.beef }, { id: guests['Mo Mealless']!, table, seat: 2 }])
  const blocked = async () => {
    const { status: code, body } = await submit(request)
    expect(code).toBe(409)
    return body.problems!.map(({ kind, items }) => [kind, ...items])
  }
  const pending = ['replies', 'Pat Pending (Test family)']
  const mealless = ['meals', 'Mo Mealless (Test family): Main']
  const seatless = ['seats', 'Sam Seatless (Test family)']
  expect(await blocked()).toEqual([pending, mealless, seatless])

  // Each one blocks by itself.
  await admin.from('guests').update({ rsvp: 'declined' }).eq('id', guests['Pat Pending']!).throwOnError()
  await settle(venue.id, made, [{ id: guests['Sam Seatless']!, table, seat: 3 }])
  expect(await blocked()).toEqual([mealless])
  await settle(venue.id, made, [{ id: guests['Mo Mealless']!, dish: made.beef }])
  await admin.from('seat_assignments').delete().eq('guest_id', guests['Sam Seatless']!).throwOnError()
  expect(await blocked()).toEqual([seatless])
  await settle(venue.id, made, [{ id: guests['Sam Seatless']!, table, seat: 3 }])
  await admin.from('guests').update({ rsvp: 'pending' }).eq('id', guests['Pat Pending']!).throwOnError()
  expect(await blocked()).toEqual([pending])
  await admin.from('guests').update({ rsvp: 'declined' }).eq('id', guests['Pat Pending']!).throwOnError()

  // A plan that no longer fits the room would print a wrong setup sheet.
  await admin.from('rooms').update({ width_mm: 5500 }).eq('id', types.room).throwOnError()
  expect(await blocked()).toEqual([['plan', 'Table 1 doesn’t fit inside the room.']])
  expect(await versions()).toEqual([])
  expect(await status()).toBe('planning')

  await admin.from('rooms').update({ width_mm: 12_000 }).eq('id', types.room).throwOnError()
  expect((await submit(request)).body).toEqual({ version: 1 })
  expect(await status()).toBe('finalised')
})

test('older versions never change after the wedding is reopened', async ({ request }) => {
  expect((await submit(request)).status).toBe(201)
  expect((await submit(request)).status).toBe(409)
  const [first] = await versions()

  expect(await reopen(request)).toBe(200)
  expect(await reopen(request)).toBe(409)
  expect(await versions()).toEqual([first])

  // Change everything that the first version recorded.
  await admin.from('guests').update({ name: 'New name', allergy_text: 'Sesame', dietary_tags: ['vegan'] }).eq('id', made.guest).throwOnError()
  await admin.from('guest_meal_choices').update({ item_id: made.risotto }).eq('guest_id', made.guest).throwOnError()
  await admin.from('menu_items').update({ name: 'Mushroom risotto' }).eq('id', made.risotto).throwOnError()
  await admin.from('layout_tables').update({ label: 'Family', x_mm: 6000 }).eq('id', table).throwOnError()
  await admin.from('rooms').update({ name: 'Barn', width_mm: 13_000 }).eq('id', types.room).throwOnError()
  await admin.from('weddings').update({ couple_names: 'Kim & Zola' }).eq('id', made.wedding).throwOnError()
  expect((await submit(request)).body).toEqual({ version: 2 })
  const after = await versions()
  expect(after).toHaveLength(2)
  expect(after[0]).toEqual(first)
  expect(JSON.stringify(after[1]!.snapshot)).toContain('Mushroom risotto')

  // Not even the server can edit or renumber one.
  const { error } = await admin.from('final_versions').update({ version_number: 9 }).eq('id', first!.id)
  expect(error?.message).toContain('cannot be changed')
})

test('a change that arrives while submitting is never missed', async () => {
  const { data: checked } = await admin.rpc('wedding_snapshot', { p_wedding_id: made.wedding }).throwOnError()
  await admin.from('guests').update({ allergy_text: 'Peanuts' }).eq('id', made.guest).throwOnError()
  const { data: member } = await admin.from('wedding_members').select('user_id').eq('wedding_id', made.wedding).single().throwOnError()
  const { error } = await admin.rpc('submit_final', { p_wedding_id: made.wedding, p_actor_id: member.user_id, p_snapshot: checked })
  expect(error).toMatchObject({ code: 'UE409', message: expect.stringContaining('Something has just changed') })
  expect(await versions()).toEqual([])
  expect(await status()).toBe('planning')
})

test('the vegetarian test', async ({ page, browser, request }) => {
  // It waits for two refreshes, each within 15 seconds.
  test.slow()
  const link = await guestLink(request, made.wedding, partner)
  const soon = { timeout: 15_000 }
  // The couple's guest list, their seating plan and the venue's page, all open. Nobody touches them.
  const [list, seats, guest] = await Promise.all([1, 2, 3].map(() => browser.newPage())) as [Page, Page, Page]
  await openApp(list)
  await button(list, /^Guests \(1\)\. /).click()
  await expect(button(list, 'Test family. Test guest, Coming, Beef')).toBeVisible()
  await openApp(seats)
  await button(seats, /^Room plan\. /).click()
  await seats.getByRole('tab', { name: 'List' }).click()
  await button(seats, /^Table 1:/).click()
  await seats.getByRole('tab', { name: 'At this table (1)' }).click()
  await expect(seats.getByText('Beef', { exact: true })).toBeVisible()
  await openConsole(page, venue.staff)
  await page.goto(weddingPage())
  const total = (name: string) => page.getByRole('row', { name: new RegExp(`^${name} `) }).getByRole('cell').last()
  await expect(total('Beef')).toHaveText('1')
  await expect(total('Risotto')).toHaveText('0')

  await guest.goto(link.path)
  await guest.getByRole('link', { name: 'Open invitation' }).click()
  await guest.getByLabel('Risotto').check()
  await guest.getByLabel('Vegetarian').check()
  await guest.getByRole('button', { name: 'Send reply' }).click()
  await expect(guest.getByText('Thank you.')).toBeVisible()
  await Promise.all([
    expect(button(list, 'Test family. Test guest, Coming, Risotto, Vegetarian')).toBeVisible(soon),
    expect(seats.getByText('Risotto', { exact: true })).toBeVisible(soon),
    expect(seats.getByText('Vegetarian', { exact: true })).toBeVisible(soon),
    expect(total('Risotto')).toHaveText('1', soon),
    expect(total('Beef')).toHaveText('0', soon),
    expect(total('Vegetarian')).toHaveText('1', soon),
  ])

  // The next kitchen sheet is correct.
  expect((await submit(request)).body).toEqual({ version: 1 })
  await expect(page.getByText('The final numbers are in.')).toBeVisible(soon)
  await page.getByRole('link', { name: 'Kitchen sheet, version 1' }).click()
  await expect(page.getByRole('heading', { name: 'Kitchen sheet: Zola & Kim' })).toBeVisible()
  await expect(total('Risotto')).toHaveText('1')
  await expect(total('Beef')).toHaveText('0')
  await expect(page.getByRole('row', { name: 'Table 1 1 Test guest Risotto Vegetarian' })).toBeVisible()
  await Promise.all([list, seats, guest].map((other) => other.close()))
})

test('the couple sees what is missing, fixes it, and submits; the venue reopens and compares', async ({ page, playwright, baseURL }) => {
  test.slow()
  await page.setViewportSize({ width: 360, height: 640 })
  await admin.from('guest_meal_choices').delete().eq('guest_id', made.guest).throwOnError()
  await openApp(page)
  await button(page, /^Final numbers\. /).click()
  await expect(page.getByRole('heading', { name: 'Missing a meal choice' })).toBeVisible()
  await expect(page.getByText('Test guest (Test family): Main')).toBeVisible()
  await expect(button(page, 'Submit final numbers')).toHaveCount(0)
  await button(page, 'Choose their meals').click()
  await button(page, /^Test family/).click()
  await page.getByRole('radio', { name: 'Beef' }).click()
  await button(page, 'Save').click()
  await expect(button(page, 'Test family. Test guest, Coming, Beef')).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Beef: 1', { exact: true })).toBeVisible()
  await button(page, 'Submit final numbers').click()
  await button(page, 'Go back').click()
  expect(await versions()).toEqual([])
  await button(page, 'Submit final numbers').click()
  await button(page, 'Submit now').click()
  await expect(page.getByRole('heading', { name: 'Your final numbers are in' })).toBeVisible()
  await expect(page.getByText(/^You submitted version 1 on /)).toBeVisible()
  await page.goBack()
  await expect(button(page, 'See your numbers')).toBeVisible()

  // An ordinary browser, because the console relies on the checks that are off in this one.
  const ordinary = await playwright.chromium.launch({ args: [] })
  const office = await (await ordinary.newContext({ baseURL })).newPage()
  await openConsole(office, venue.staff)
  await office.goto(`${venue.home}/weddings`)
  await expect(office.getByText('Final numbers are in')).toBeVisible()
  await office.goto(weddingPage())
  await expect(office.getByText(`by ${partner}`)).toBeVisible()
  await office.getByRole('button', { name: 'Reopen the wedding' }).click()
  await office.getByRole('button', { name: 'Yes, reopen' }).click()
  await expect(office.getByText('so version 1 may be out of date.')).toBeVisible()
  // The couple's open app notices by itself.
  await expect(button(page, 'Check and submit')).toBeVisible({ timeout: 15_000 })

  await admin.from('guests').update({ allergy_text: 'Nuts!!  (all)' }).eq('id', made.guest).throwOnError()
  await button(page, 'Check and submit').click()
  await expect(page.getByText('Your venue has reopened your numbers')).toBeVisible()
  await button(page, 'Submit final numbers').click()
  await button(page, 'Submit now').click()
  await expect(page.getByText(/^You submitted version 2 on /)).toBeVisible()

  await office.reload()
  await office.getByRole('link', { name: 'What changed, version 2' }).click()
  await expect(office.getByRole('heading', { name: 'What changed from version 1 to version 2' })).toBeVisible()
  const change = office.getByRole('row', { name: /^Test guest Allergies/ }).getByRole('cell')
  expect(await change.last().textContent()).toBe('Nuts!!  (all)')
  await expect(office.getByRole('row')).toHaveCount(4)
  expect((await new AxeBuilder({ page: office }).analyze()).violations).toEqual([])

  // The older sheet says that it is old.
  await office.goto(`${weddingPage()}/versions/1/kitchen`)
  await expect(office.getByText('Out of date: version 2 has replaced this one.')).toBeVisible()
  await ordinary.close()
})

test('sheets belong to one venue, and to real versions', async ({ page, request }) => {
  await submit(request)
  await openConsole(page, 'admin@lakeside.example')
  for (const path of ['', '/kitchen', '/setup']) {
    const response = await page.goto(`${weddingPage()}/versions/1${path}`)
    expect(response!.status()).toBe(404)
    await expect(page.getByText('Test guest')).toHaveCount(0)
  }
  await page.context().clearCookies()
  await openConsole(page, venue.staff)
  for (const path of ['1', '2/kitchen', '0/setup', 'x/kitchen', '1?since=1']) {
    expect((await page.goto(`${weddingPage()}/versions/${path}`))!.status(), path).toBe(404)
  }
})

test('the sheets print in black and white on A4, with nothing cut off', async ({ page, request }) => {
  // The hardest case: a full room, long names, and allergy text of the greatest length.
  const long = 'Unbroken'.repeat(12)
  const allergy = `  ${'Nuts, even traces.\n'.repeat(10)}${'x'.repeat(290)}`
  const placed = await placeTables(venue.id, made.wedding, Array.from({ length: 19 }, (_, index) => ({
    type: index < 13 ? types.round : types.long,
    label: index === 0 ? 'The bride’s grandparents' : index === 1 ? 'Unbrokentablenameofthirtychars' : `Table ${index + 2}`,
    x: 1500 + (index % 4) * 2900,
    y: 7500 + Math.floor(index / 4) * 2700,
  })))
  await admin.from('rooms').update({ max_seated_guests: 200 }).eq('id', types.room).throwOnError()
  const guests = await addGuests(venue.id, made.wedding, Array.from({ length: 149 }, (_, index) => ({
    name: index === 0 ? long : `Guest ${index}`,
    age_group: index % 5 ? 'adult' : 'child',
    dietary_tags: index % 3 ? [] : ['vegetarian', 'no_gluten'],
    allergy_text: index === 0 ? allergy : index % 4 ? '' : `Allergy of guest ${index}`,
  })))
  const seats = Object.entries(placed).flatMap(([label, id], index) => Array.from({ length: index < 13 ? 10 : 8 }, (_, seat) => ({ label, table: id, seat: seat + 1 })))
  await settle(venue.id, made, Object.values(guests).map((id, index) => ({ id, dish: index % 3 ? made.beef : made.risotto, ...seats[index]! })))
  const { body } = await submit(request)
  expect(body).toEqual({ version: 1 })

  await openConsole(page, venue.staff)
  // A4 without its margins is 186 mm wide.
  const width = Math.floor((186 / 25.4) * 96)
  await page.setViewportSize({ width, height: 1000 })
  for (const sheet of ['kitchen', 'setup']) {
    await page.emulateMedia({ media: 'screen' })
    await page.goto(`${weddingPage()}/versions/1/${sheet}`)
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
    await expect(page.getByRole('navigation')).toBeHidden()
    const words = page.locator('main')
    for (const text of ['Zola & Kim', '4 May 2030', 'Version 1', 'submitted', 'Confirm all allergies directly before service']) {
      await expect(words).toContainText(text)
    }
    const found = await page.evaluate((paper) => {
      const wrong: string[] = []
      const colours = new Set<string>()
      const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement!
        if (!node.textContent!.trim() || !parent.checkVisibility()) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const box of range.getClientRects()) {
          if (box.left < -0.5 || box.right > paper + 0.5) wrong.push(node.textContent!.slice(0, 40))
        }
        const style = getComputedStyle(parent)
        colours.add(parent.closest('svg') ? style.fill : style.color)
        // A heading of one column must not run into the next.
        const cell = parent.closest('td, th')
        if (cell && cell.scrollWidth > cell.clientWidth + 1) wrong.push(`cell: ${node.textContent!.slice(0, 40)}`)
      }
      return { wrong, colours: [...colours].sort() }
    }, width)
    expect(found.wrong, sheet).toEqual([])
    expect(found.colours.filter((colour) => !['rgb(0, 0, 0)', 'rgb(68, 68, 68)'].includes(colour)), sheet).toEqual([])
    // Tables keep clear of the paper's edge, or their last border is cut.
    const edges = await page.locator('main table table').evaluateAll((all) => all.map((each) => each.getBoundingClientRect().right))
    expect(Math.max(...edges)).toBeLessThan(width)
    // The heading repeats on each page.
    await expect(page.locator('main thead').first()).toHaveCSS('display', 'table-header-group')
    const pdf = await page.pdf({ preferCSSPageSize: true, path: process.env.SHOTS && `${process.env.SHOTS}/${sheet}.pdf` })
    // 210 by 297 mm, in points.
    expect(pdf.toString('latin1')).toMatch(/\/MediaBox \[0 0 59[45](\.\d+)? 84[12](\.\d+)?\]/)
    if (sheet === 'kitchen') {
      expect(await page.getByRole('row', { name: new RegExp(long) }).getByRole('cell').last().textContent()).toBe(allergy)
    } else {
      // Every table is named, and the room is drawn at the scale it says.
      for (const label of Object.keys(placed)) await expect(page.getByRole('cell', { name: label, exact: true })).toBeVisible()
      await expect(page.getByText('Scale 1:125 when printed on A4 at 100%.')).toBeVisible()
      const walls = await page.getByTestId('walls').evaluate((node) => node.getBoundingClientRect().width)
      expect((walls / 96) * 25.4).toBeCloseTo(12_000 / 125, 0)
    }
  }
})
