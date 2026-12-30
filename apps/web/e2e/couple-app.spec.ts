import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  admin,
  emailedLink,
  makePartner,
  makeRoom,
  makeVenue,
  makeWedding,
  newAddress,
  placeTables,
  postAs,
  seededPassword,
  tokenFor,
  type TestVenue,
} from './helpers'

// The phone app itself, drawn in a phone-sized browser. A phone lets an app
// call any server, and a browser doesn't, so that one check is turned off.
const app = 'http://localhost:3102'
test.use({
  viewport: { width: 390, height: 844 },
  launchOptions: { args: ['--disable-web-security'] },
})

// Each test has its own venue, so they can run side by side.
test.describe.configure({ mode: 'parallel' })

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
})
test.afterEach(() => venue.remove())

async function openApp(page: Page, email: string) {
  await page.goto(app)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(seededPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const background = (page: Page, name: string) =>
  button(page, name).evaluate((node) => getComputedStyle(node).backgroundColor)

test('the guest list shows who replied and who still has to', async ({ page }) => {
  const { data: family } = await admin.from('households').select('id').eq('wedding_id', made.wedding).single().throwOnError()
  const inWedding = { venue_id: venue.id, wedding_id: made.wedding }
  const { data: other } = await admin.from('households').insert({ ...inWedding, display_name: 'The Dlaminis' }).select('id').single().throwOnError()
  await admin
    .from('guests')
    .insert([
      { ...inWedding, household_id: family.id, name: 'Mia', rsvp: 'pending' },
      { ...inWedding, household_id: other.id, name: 'Sam', rsvp: 'declined' },
    ])
    .throwOnError()
  await page.setViewportSize({ width: 360, height: 640 })
  await openApp(page, partner)
  await button(page, /^Guests \(3\)\./).click()
  const filter = (name: string) => page.getByRole('radiogroup', { name: 'Show guests by reply' }).getByRole('radio', { name, exact: true })
  const rows = button(page, /^(Test family|The Dlaminis)\./)
  await expect(rows).toHaveCount(2)

  await filter('No reply (1)').click()
  await expect(page.getByText('1 guest still to reply in 1 household')).toBeVisible()
  await expect(rows).toHaveCount(1)
  await expect(button(page, 'Test family. Mia, No reply')).toBeVisible()
  await filter('Replied (2)').click()
  await expect(page.getByText('2 guests who replied in 2 households')).toBeVisible()
  await expect(page.getByText('Mia')).toHaveCount(0)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // An experimental rule. It joins a row's lines without spaces, so it can't match them to the label that is read aloud.
    .disableRules('label-content-name-mismatch')
    .analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
  await filter('Not coming (1)').click()
  await expect(rows).toHaveCount(1)
  await page.getByLabel('Search').fill('mia')
  await expect(page.getByText('No guest with that name and reply.')).toBeVisible()
  await page.getByLabel('Search').fill('')

  // A reply that arrives moves the guest by itself.
  await filter('No reply (1)').click()
  await admin.from('guests').update({ rsvp: 'declined' }).eq('wedding_id', made.wedding).eq('name', 'Mia').throwOnError()
  await expect(filter('No reply (0)')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('No guests here at the moment.')).toBeVisible()
})

test('couples from two venues see two brands in the same app', async ({ browser }) => {
  const other = await makeVenue()
  try {
    const theirs = await makeWedding(other.id)
    const looks = [
      { at: venue, partner, name: 'Fig Tree Farm', colour: '#0a5c36', rgb: 'rgb(10, 92, 54)', ink: 'rgb(255, 255, 255)', font: 'lora', family: /Lora_600/ },
      { at: other, partner: await makePartner(other.id, theirs.wedding), name: 'Dune House', colour: '#ffe066', rgb: 'rgb(255, 224, 102)', ink: 'rgb(31, 29, 26)', font: 'playfair', family: /PlayfairDisplay_600/ },
    ]
    for (const look of looks) {
      await admin.from('venues').update({ name: look.name }).eq('id', look.at.id).throwOnError()
      await admin
        .from('venue_branding')
        .update({ primary_colour: look.colour, font: look.font, welcome_text: `Welcome to ${look.name}` })
        .eq('venue_id', look.at.id)
        .throwOnError()
      // Leaves something to do, so the main button shows.
      await admin.from('households').delete().eq('venue_id', look.at.id).throwOnError()

      const page = await browser.newPage()
      await page.goto(app)
      await expect(page.getByRole('img', { name: 'Nodes & Notions' })).toBeVisible()
      await openApp(page, look.partner)
      await expect(page.getByText(`Welcome to ${look.name}`)).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toHaveCSS('font-family', look.family)
      expect(await page.evaluate((name) => document.fonts.check(`16px ${name}`), look.family.source + 'SemiBold')).toBe(true)
      expect(await background(page, 'Add guests')).toBe(look.rgb)
      // Nothing of the makers' look is left.
      await expect(page.getByRole('img', { name: 'Nodes & Notions' })).toBeHidden()
      await expect(button(page, 'Add guests').getByText('Add guests')).toHaveCSS('color', look.ink)
      await page.close()
    }
  } finally {
    await other.remove()
  }
})

test('a couple accepts the emailed invitation in the app', async ({ page, request }) => {
  const address = newAddress('couple')
  await postAs(request, await tokenFor(venue.staff), { kind: 'couple', weddingId: made.wedding, email: address })
  const link = `http://localhost:3101${await emailedLink(request, address)}`

  await page.goto(app)
  await button(page, 'I have an invitation').click()
  await page.getByLabel('Invitation link').fill('hello')
  await button(page, 'Accept invitation').click()
  await expect(page.getByText('Paste the whole link')).toBeVisible()
  await page.getByLabel('Invitation link').fill(link)
  await page.getByLabel('Choose a password').fill('short')
  await button(page, 'Accept invitation').click()
  await expect(page.getByText('at least 10 characters.')).toBeVisible()
  await page.getByLabel('Choose a password').fill(seededPassword)
  await button(page, 'Accept invitation').click()
  await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()

  // The link works once.
  await button(page, 'Sign out').click()
  await button(page, 'I have an invitation').click()
  await page.getByLabel('Invitation link').fill(link)
  await page.getByLabel('Choose a password').fill(seededPassword)
  await button(page, 'Accept invitation').click()
  await expect(page.getByText('has already been used')).toBeVisible()
})

test('both partners sign in and see each other’s changes', async ({ page, browser }) => {
  const second = await browser.newPage()
  await openApp(page, partner)
  await openApp(second, await makePartner(venue.id, made.wedding))
  await button(second, /^Guests \(1\)\. /).click()
  await expect(button(second, /^Test family/)).toBeVisible()

  // The first partner adds a household.
  await button(page, /^Guests \(1\)\. /).click()
  await button(page, 'Add a household').click()
  await page.getByLabel('Guest 1', { exact: true }).fill('Ada Moyo')
  await page.getByRole('radiogroup', { name: 'Guest 1 reply' }).getByRole('radio', { name: 'Not coming' }).click()
  await button(page, 'Add another guest').click()
  await button(page, 'Save').click()
  await expect(page.getByText('Enter a name for each guest.')).toBeVisible()
  await page.getByLabel('Guest 2', { exact: true }).fill('Ben Moyo')
  await page.getByRole('radiogroup', { name: 'Guest 2 age' }).getByRole('radio', { name: 'Child' }).click()
  await button(page, 'Save').click()
  await expect(button(page, 'Ada Moyo & Ben Moyo. Ada Moyo, Not coming. Ben Moyo, No reply')).toBeVisible()

  // The second partner sees it on returning to the list, and changes it.
  await second.goBack()
  await expect(button(second, /^Guests \(3\)\. /)).toBeVisible()
  await button(second, /^Guests \(3\)\. /).click()
  await button(second, /^Ada Moyo/).click()
  await second.getByRole('radiogroup', { name: 'Guest 2 reply' }).getByRole('radio', { name: 'Coming', exact: true }).click()

  // The first partner opens the same household before that is saved.
  await button(page, /^Ada Moyo/).click()
  await expect(page.getByLabel('Guest 1', { exact: true })).toHaveValue('Ada Moyo')
  await button(second, 'Save').click()
  await expect(button(second, /Ben Moyo, Coming$/)).toBeVisible()

  // An older copy can't overwrite the newer one.
  await page.getByLabel('Guest 1', { exact: true }).fill('Ada M')
  await button(page, 'Save').click()
  await expect(page.getByText('This household has changed since you opened it.')).toBeVisible()
  await page.goBack()
  await expect(button(page, /Ben Moyo, Coming$/)).toBeVisible()

  // One deletes it, and it is gone for the other.
  await button(page, /^Ada Moyo/).click()
  await button(page, 'Delete household').click()
  await button(page, 'Yes, delete household').click()
  // Back on the list means that it has been deleted.
  await expect(button(page, 'Add a household')).toBeVisible()
  await expect(button(page, /^Ada Moyo/)).toHaveCount(0)
  await button(second, /^Ada Moyo/).click()
  await expect(second.getByRole('heading', { name: 'No longer on your list' })).toBeVisible()
  await second.close()
})

test('150 guests are added from a pasted list, scrolled and searched', async ({ page }) => {
  await openApp(page, partner)
  await button(page, /^Guests \(1\)\. /).click()
  await button(page, 'Paste a list').click()
  await button(page, 'Check the list').click()
  await expect(page.getByText('Add at least one guest.')).toBeVisible()

  const lines = Array.from({ length: 74 }, (_, index) => `Guest A${index}, Guest B${index}`)
  await page.getByLabel('Guest list').fill([...lines, 'Test guest', 'Mia (child)'].join('\n'))
  await button(page, 'Check the list').click()
  await expect(page.getByRole('heading', { name: '150 guests in 76 households' })).toBeVisible()
  await expect(page.getByText('more than once: Test guest.')).toBeVisible()
  await expect(page.getByText('Mia (child)')).toBeVisible()
  // Nothing is saved before the couple agrees.
  const count = () => admin.from('guests').select('id', { count: 'exact', head: true }).eq('wedding_id', made.wedding)
  expect((await count()).count).toBe(1)

  await button(page, 'Add 150 guests').click()
  await expect(page.getByText('151 guests in 77 households')).toBeVisible()
  expect((await count()).count).toBe(151)

  // Scroll to the end of the list, which draws rows as they come into view.
  const last = button(page, /^Test guest\./)
  await page.getByTestId('guest-list').hover()
  await expect(async () => {
    await page.mouse.wheel(0, 3000)
    await expect(last).toBeInViewport({ timeout: 200 })
  }).toPass({ timeout: 15_000 })

  await page.mouse.wheel(0, -100_000)
  await page.getByLabel('Search').fill('guest b73')
  await expect(button(page, /^Guest A73/)).toBeVisible()
  await expect(button(page, /^Guest A1 /)).toHaveCount(0)
  await page.getByLabel('Search').fill('nobody')
  await expect(page.getByText('No guest has that name.')).toBeVisible()
})

test('home shows the replies and what still needs doing', async ({ page }) => {
  await openApp(page, partner)
  await expect(button(page, 'Guests (1). 1 coming. 0 no reply, 0 not coming.')).toBeVisible()
  await expect(button(page, 'Dishes. 1 of 1. have chosen.')).toBeVisible()
  await expect(button(page, 'Costs. None yet.')).toBeVisible()
  await expect(page.getByText(/^4 May 2030 · In \d+ days$/)).toBeVisible()
  await expect(page.getByText('Your venue hasn’t chosen your room yet.')).toBeVisible()
  const { round } = await makeRoom(venue.id, made.wedding)
  await page.reload()
  await expect(button(page, 'Place tables')).toBeVisible()
  const tables = await placeTables(venue.id, made.wedding, [{ type: round, label: 'Table 1', x: 5000, y: 5000 }])
  await page.reload()
  await expect(page.getByText('1 guest coming without a seat.')).toBeVisible()
  await admin
    .from('seat_assignments')
    .insert({ venue_id: venue.id, wedding_id: made.wedding, guest_id: made.guest, layout_table_id: tables['Table 1']!, seat_number: 1 })
    .throwOnError()
  await page.reload()
  await expect(page.getByText('Everyone has replied, chosen and has a seat.')).toBeVisible()

  await admin.from('guest_meal_choices').delete().eq('guest_id', made.guest).throwOnError()
  await admin.from('wedding_menu_items').delete().eq('wedding_id', made.wedding).throwOnError()
  await page.reload()
  await expect(page.getByText('Choose which dishes to offer for: Main.')).toBeVisible()

  await button(page, 'Choose dishes').click()
  await page.getByRole('switch', { name: 'Offer Risotto' }).click()
  await expect(page.getByRole('switch', { name: 'Offer Risotto' })).toBeChecked()
  await page.goBack()
  await expect(page.getByText('1 guest coming without a full meal choice.')).toBeVisible()
})

test('withdrawing a dish that guests chose warns first', async ({ page }) => {
  const choices = () => admin.from('guest_meal_choices').select('item_id').eq('guest_id', made.guest).throwOnError()
  await openApp(page, partner)
  await button(page, /^Dishes\. /).click()
  const beef = page.getByRole('switch', { name: 'Offer Beef' })
  await expect(beef).toBeChecked()
  await beef.click()
  await expect(page.getByText('1 guest has chosen Beef.')).toBeVisible()
  await button(page, 'Go back').click()
  await expect(beef).toBeChecked()
  expect((await choices()).data).toHaveLength(1)

  await beef.click()
  await button(page, 'Stop offering it').click()
  await expect(beef).not.toBeChecked()
  expect((await choices()).data).toEqual([])
})

/** Controls how the database answers the app. */
async function controlDatabase(page: Page) {
  const database = {
    mode: 'normal' as 'normal' | 'slow' | 'error' | 'offline',
    /** Which tables the mode applies to. */
    table: /./,
    release: () => {},
  }
  // One screen reads through the API, because the server decides what is still missing.
  await page.route(/\/rest\/v1\/|\/api\/weddings\/[^/]+\/final$/, async (route) => {
    const table = new URL(route.request().url()).pathname.split('/').at(-1)!
    const mode = database.table.test(table) ? database.mode : 'normal'
    if (mode === 'offline') return route.abort('internetdisconnected')
    if (mode === 'error') return route.fulfill({ status: 500, json: { message: 'broken' } })
    if (mode === 'slow') {
      await new Promise<void>((resolve) => {
        const earlier = database.release
        database.release = () => {
          earlier()
          resolve()
        }
      })
    }
    // The page may have moved on while this waited.
    await route.continue().catch(() => {})
  })
  return database
}

/** Each screen, the buttons that lead to it, and the data it needs. */
const screens = [
  { name: 'home', what: 'your wedding', table: /wedding_members/, taps: [] },
  { name: 'dishes', what: 'your menu', table: /menu_courses/, taps: [/^Dishes\. /] },
  { name: 'guests', what: 'your guests', table: /households/, taps: [/^Guests \(1\)\. /] },
  { name: 'household', what: 'this household', table: /households/, taps: [/^Guests \(1\)\. /, /^Test family/] },
  { name: 'import', what: 'your guests', table: /households/, taps: [/^Guests \(1\)\. /, 'Paste a list'] },
  { name: 'room plan', what: 'your room plan', table: /^weddings$/, taps: [/^Room plan\. /] },
  { name: 'arrange tables', what: 'your room plan', table: /^weddings$/, taps: [/^Room plan\. /, 'Arrange tables'] },
  { name: 'table', what: 'this table', table: /^weddings$/, taps: [/^Room plan\. /, 'List', /^Table 1:/] },
  { name: 'invitation', what: 'your invitation', table: /^invitation_cards$/, taps: [/^Invitation\. /] },
  { name: 'venue', what: 'your venue', table: /^venue_details$/, taps: [/^Your venue\. /] },
  { name: 'costs', what: 'your costs', table: /^wedding_costs$/, taps: [/^Costs\. /] },
  { name: 'final numbers', what: 'your final numbers', table: /^final$/, taps: [/^Final numbers\. /] },
]
for (const { name, what, table, taps } of screens) {
  test(`the ${name} screen shows loading, error and no-connection states`, async ({ page }) => {
    const { round } = await makeRoom(venue.id, made.wedding)
    await placeTables(venue.id, made.wedding, [{ type: round, label: 'Table 1', x: 5000, y: 5000 }])
    const database = await controlDatabase(page)
    database.table = table
    const problem = page.getByRole('heading', { name: /^(No connection|Something went wrong)$/ })
    const loading = page.getByLabel(`Loading ${what}`)
    await openApp(page, partner)
    await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()

    /** Opens the screen, with only its own data in this state. */
    async function open(mode: typeof database.mode) {
      database.mode = 'normal'
      if (taps.length === 0) database.mode = mode
      await page.goto(app)
      for (const [index, tap] of taps.entries()) {
        const target = tap === 'List' ? page.getByRole('tab', { name: tap }) : button(page, tap)
        await expect(target).toBeVisible()
        if (index === taps.length - 1) database.mode = mode
        await target.click()
      }
    }

    await open('slow')
    await expect(loading).toBeVisible()
    database.mode = 'normal'
    database.release()
    await expect(loading).toHaveCount(0)
    await expect(problem).toHaveCount(0)

    for (const [mode, title] of [
      ['error', 'Something went wrong'],
      ['offline', 'No connection'],
    ] as const) {
      await open(mode)
      await expect(problem).toHaveText(title)
      await expect(page.getByRole('alert')).toContainText(what)
      database.mode = 'normal'
      await button(page, 'Try again').click()
      await expect(problem).toHaveCount(0)
    }
  })
}

test('a failed refresh keeps what was loaded, and empty screens say what to do', async ({ page }) => {
  const database = await controlDatabase(page)
  await openApp(page, partner)
  // A refresh that fails keeps what was loaded, and says so.
  await button(page, /^Guests \(1\)\. /).click()
  await expect(button(page, /^Test family/)).toBeVisible()
  database.mode = 'offline'
  await button(page, 'Add a household').click()
  await expect(page.getByLabel('Guest 1', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByText('No connection. This is what we last loaded.')).toBeVisible()
  await expect(button(page, /^Test family/)).toBeVisible()
  database.mode = 'normal'

  // Empty states.
  await admin.from('households').delete().eq('wedding_id', made.wedding).throwOnError()
  await admin.from('wedding_menu_items').delete().eq('wedding_id', made.wedding).throwOnError()
  await admin.from('weddings').update({ menu_id: null }).eq('id', made.wedding).throwOnError()
  await page.goto(app)
  await expect(page.getByText('No guests yet.')).toBeVisible()
  await expect(page.getByText('Your venue hasn’t set your menu yet.')).toBeVisible()
  await button(page, /^Room plan\. /).click()
  await expect(page.getByRole('heading', { name: 'No room yet' })).toBeVisible()
  await page.goBack()
  await button(page, /^Dishes\. /).click()
  await expect(page.getByRole('heading', { name: 'No menu yet' })).toBeVisible()
  await page.goBack()
  await button(page, /^Guests \(0\)\. /).click()
  await expect(page.getByText('No guests yet. Paste a list')).toBeVisible()
})

test('saving without a connection keeps what was typed', async ({ page }) => {
  await openApp(page, partner)
  await button(page, /^Guests \(1\)\. /).click()
  await button(page, 'Add a household').click()
  await page.getByLabel('Guest 1', { exact: true }).fill('Ada Moyo')
  await page.route(/:3101\/api\//, (route) => route.abort('internetdisconnected'))
  await button(page, 'Save').click()
  await expect(page.getByText('There’s no connection.')).toBeVisible()
  await page.unroute(/:3101\/api\//)
  await button(page, 'Save').click()
  await expect(button(page, /^Ada Moyo/)).toBeVisible()

  // Signing in says so too.
  await page.goBack()
  await button(page, 'Sign out').click()
  await page.route(/\/auth\/v1\//, (route) => route.abort('internetdisconnected'))
  await page.getByLabel('Email').fill(partner)
  await page.getByLabel('Password').fill(seededPassword)
  await button(page, 'Sign in').click()
  await expect(page.getByText('There’s a problem with the connection.')).toBeVisible()
})

test('a couple shares a link, sees the reply arrive, and cancels the link', async ({ page, browser }) => {
  // Stands in for the phone's share sheet.
  await page.addInitScript(() => {
    const shared: string[] = []
    Object.assign(window, { shared })
    Object.defineProperty(navigator, 'share', { value: async ({ text }: { text: string }) => void shared.push(text) })
  })
  const shared = () => page.evaluate(() => (window as unknown as { shared: string[] }).shared)
  const linkIn = (text: string) => text.match(/http:\S+\/i\/\S+$/)![0]
  const share = async (times: number) => {
    await button(page, 'Share invitation').click()
    await expect.poll(async () => (await shared()).length).toBe(times)
    return (await shared()).at(-1)!
  }

  await openApp(page, partner)
  await button(page, /^Guests \(1\)\. /).click()
  await button(page, /^Test family/).click()
  await expect(page.getByText('No reply through the link yet.')).toBeVisible()
  const message = await share(1)
  expect(message).toContain('the wedding of Zola & Kim, 4 May 2030 at Test Venue.')
  // The same link again, not a new one each time.
  expect(linkIn(await share(2))).toBe(linkIn(message))

  // The couple watches the list while a guest replies, and touches nothing.
  await page.goBack()
  await expect(button(page, 'Test family. Test guest, Coming, Beef')).toBeVisible()
  const guest = await browser.newPage()
  await guest.goto(linkIn(message))
  await guest.getByRole('link', { name: 'Open invitation' }).click()
  await guest.getByLabel('Risotto').check()
  await guest.getByLabel('Vegetarian').check()
  await guest.getByLabel('Allergies for Test guest').fill('Nuts!! (all)')
  await guest.getByRole('button', { name: 'Send reply' }).click()
  await expect(guest.getByText('Thank you.')).toBeVisible()
  await expect(
    button(page, 'Test family. Test guest, Coming, Risotto, Vegetarian, Allergies: Nuts!! (all)'),
  ).toBeVisible({ timeout: 15_000 })

  await button(page, /^Test family/).click()
  await expect(page.getByText(/^Last replied /)).toBeVisible()
  await button(page, 'Cancel the link').click()
  await button(page, 'Yes, cancel the link').click()
  await expect(page.getByText('The old link no longer works.')).toBeVisible()
  expect((await guest.goto(linkIn(message)))?.status()).toBe(404)
  expect((await guest.goto(linkIn(await share(3))))?.status()).toBe(200)
  await guest.close()
})

test('the couple can still edit answers after the last day to reply', async ({ page }) => {
  await admin.from('weddings').update({ rsvp_deadline: '2026-01-01T00:00:00Z' }).eq('id', made.wedding).throwOnError()
  await openApp(page, partner)
  await button(page, /^Guests \(1\)\. /).click()
  await button(page, /^Test family/).click()
  await expect(page.getByRole('radio', { name: 'Beef' })).toBeChecked()
  await page.getByRole('radio', { name: 'Risotto' }).click()
  await page.getByRole('checkbox', { name: 'No gluten' }).click()
  await page.getByLabel('Guest 1 allergies').fill('  Shellfish ')
  await button(page, 'Save').click()
  await expect(button(page, /Risotto, No gluten, Allergies:\s+Shellfish/)).toBeVisible()
  const { data } = await admin.from('guests').select('allergy_text').eq('id', made.guest).single().throwOnError()
  expect(data.allergy_text).toBe('  Shellfish ')
})

test('someone from a venue team finds no wedding here', async ({ page }) => {
  await openApp(page, venue.staff)
  await expect(page.getByText('Venue teams sign in on the web.')).toBeVisible()
})

test('the bar at the bottom opens the main parts, and makes way for the room plan', async ({ page }) => {
  await openApp(page, partner)
  const bar = page.getByRole('navigation', { name: 'Main' })
  const open = (name: string) => bar.getByRole('link', { name }).click()
  await expect(bar.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  await open('Guests')
  await expect(button(page, 'Add a household')).toBeVisible()
  await open('Costs')
  await expect(page.getByRole('heading', { name: 'No costs yet' })).toBeVisible()
  await expect(bar.getByRole('link', { name: 'Costs' })).toHaveAttribute('aria-current', 'page')
  // Going back always leads home, not through every part that was open.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()
  await open('Invitation')
  await open('Home')
  await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()
  await open('Room plan')
  await expect(page.getByRole('heading', { name: 'No room yet' })).toBeVisible()
  await expect(bar).toBeHidden()
})
