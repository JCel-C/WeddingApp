import { expect, test, type Page } from '@playwright/test'
import { admin, makePartner, makeRoom, makeVenue, makeWedding, placeTables, seededPassword, signIn, type TestVenue } from './helpers'

/** A small phone, where space is tightest. */
const phone = { width: 360, height: 640 }
// The couple's app, drawn in a phone-sized browser, as in couple-app.spec.ts.
test.use({ viewport: phone, launchOptions: { args: ['--disable-web-security'] } })
test.describe.configure({ mode: 'parallel' })

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let types: Awaited<ReturnType<typeof makeRoom>>
let partner: string
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  types = await makeRoom(venue.id, made.wedding)
  partner = await makePartner(venue.id, made.wedding)
})
test.afterEach(() => venue.remove())

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
/** The screen on top. The ones beneath it stay in the page. */
const drawn = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true }).last()

async function openPlan(page: Page, email = partner) {
  await page.goto('http://localhost:3102')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(seededPassword)
  await button(page, 'Sign in').click()
  await button(page, /^Room plan\. /).click()
  await expect(button(page, 'Arrange tables')).toBeVisible()
}
async function openEditor(page: Page) {
  await button(page, 'Arrange tables').click()
  await expect(button(page, /^Add Round/)).toBeVisible()
}
const tab = (page: Page, name: string | RegExp) => page.getByRole('tab', { name }).filter({ visible: true }).last()
async function middle(page: Page, label: string) {
  const box = (await drawn(page, `plan-table ${label}`).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
/** Opens a table's controls from the list, without touching the plan. */
async function openTable(page: Page, label: string) {
  await tab(page, 'List').click()
  const back = button(page, 'All tables')
  if (await back.isVisible()) await back.click()
  await button(page, label).click()
}
/** Drags a table by a distance in the room, and holds it there. */
async function dragBy(page: Page, label: string, xMm: number, yMm: number) {
  const room = (await drawn(page, 'plan-room').boundingBox())!
  const start = await middle(page, label)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + (xMm / 12_000) * room.width, start.y + (yMm / 20_000) * room.height, { steps: 15 })
}
const places = async () => {
  const { data } = await admin
    .from('layout_tables')
    .select('label, x_mm, y_mm, rotation_degrees')
    .eq('wedding_id', made.wedding)
    .order('label')
    .throwOnError()
  return data
}
const twoTables = () =>
  placeTables(venue.id, made.wedding, [
    { type: types.round, label: 'Table 1', x: 3000, y: 5000 },
    { type: types.long, label: 'Table 2', x: 8000, y: 5000 },
  ])

test('dragging shows a clash as it happens, and it can’t be saved until it’s fixed', async ({ page }) => {
  await twoTables()
  const before = await places()
  await openPlan(page)
  await openEditor(page)
  const border = () => drawn(page, 'plan-shape Table 1').evaluate((node) => getComputedStyle(node).borderTopStyle)
  await expect.poll(border).toBe('solid')

  // Still held: the clash shows before letting go.
  await dragBy(page, 'Table 1', 4800, 0)
  await expect(page.getByRole('alert')).toHaveText('Table 1 overlaps Table 2.')
  expect(await border()).toBe('dashed')
  await page.mouse.up()
  await expect(button(page, 'Save plan')).toBeDisabled()

  await dragBy(page, 'Table 1', -9000, 0)
  await page.mouse.up()
  await expect(page.getByRole('alert')).toHaveText('Table 1 doesn’t fit inside the room.')
  await expect(button(page, 'Save plan')).toBeDisabled()
  expect(await places()).toEqual(before)

  await dragBy(page, 'Table 1', 3000, 6000)
  await page.mouse.up()
  await expect(page.getByText('Every table fits.')).toBeVisible()
  await button(page, 'Save plan').click()
  await expect(button(page, 'Arrange tables')).toBeVisible()
  const [moved, still] = await places()
  expect(still).toEqual(before[1])
  // About where the finger left it. The first few pixels only start the drag.
  expect(Math.abs(moved!.x_mm - 3000)).toBeLessThan(500)
  expect(Math.abs(moved!.y_mm - 11_000)).toBeLessThan(500)
})

test('every action works without dragging', async ({ page }) => {
  await openPlan(page)
  await expect(page.getByText('No tables yet.')).toBeVisible()
  await openEditor(page)
  await tab(page, 'List').click()
  await button(page, 'Add Round (0/14)').click()
  await button(page, 'Add Long (0/6)').click()
  await button(page, 'Add Long (1/6)').click()

  await openTable(page, 'Table 2')
  await page.getByLabel('Table name').fill('Family')
  await page.getByRole('radio', { name: '2 m', exact: true }).click()
  for (const way of ['Down', 'Down', 'Down', 'Right', 'Left', 'Up']) await button(page, way).click()
  await button(page, 'Turn right 15°').click()
  await button(page, 'Turn left 15°').click()
  await button(page, 'Turn left 15°').click()
  const spot = await page.getByText(/^Its middle is/).innerText()
  await openTable(page, 'Table 3')
  await button(page, 'Remove Table 3').click()
  await button(page, 'Save plan').click()
  await expect(button(page, 'Arrange tables')).toBeVisible()
  await tab(page, 'List').click()
  await expect(button(page, 'Family: 0 of 8 seats taken')).toBeVisible()

  const [family, first] = await places()
  expect(first).toMatchObject({ label: 'Table 1', rotation_degrees: 0 })
  expect(family).toMatchObject({ label: 'Family', rotation_degrees: 345 })
  expect(spot).toContain(`${family!.x_mm / 1000} m from the left wall and ${family!.y_mm / 1000} m from the top wall`)

  // Seating, from the list as well.
  await button(page, 'Family: 0 of 8 seats taken').click()
  await button(page, 'Seat Test guest, Test family').click()
  await expect(page.getByText('Everyone who is coming has a seat.')).toBeVisible()
  await tab(page, /^At this table/).click()
  await button(page, 'Take Test guest off seat 1').click()
  await tab(page, /^Add guests/).click()
  await expect(button(page, 'Seat Test guest, Test family')).toBeVisible()
})

test('tapping a table seats guests, and the venue sees the same plan', async ({ page, browser }) => {
  const ids = await twoTables()
  await admin.from('layout_tables').update({ rotation_degrees: 30 }).eq('id', ids['Table 2']!).throwOnError()
  const { data: guest } = await admin.from('guests').select('household_id').eq('id', made.guest).single().throwOnError()
  const household = guest.household_id
  await admin.from('guests').insert(
    [['Ada', 'attending'], ['Ben', 'attending'], ['Cleo', 'pending']].map(([name, rsvp]) => ({
      venue_id: venue.id, wedding_id: made.wedding, household_id: household, name: name!, rsvp: rsvp!,
    })),
  )
  await openPlan(page)
  await expect(drawn(page, 'plan-table Table 1')).toContainText('0/10')
  const table = await middle(page, 'Table 1')
  await page.mouse.click(table.x, table.y)
  await expect(page.getByRole('heading', { name: 'Table 1' })).toBeVisible()
  await expect(tab(page, 'Add guests (3)')).toBeVisible()
  await expect(page.getByText('1 guest hasn’t replied yet.')).toBeVisible()
  await expect(button(page, /^Seat Cleo/)).toHaveCount(0)

  await tab(page, /^At this table/).click()
  await button(page, 'Choose a guest for seat 4').click()
  await expect(page.getByText('Tap a guest for seat 4.')).toBeVisible()
  await button(page, /^Seat Ada/).click()
  // Without a choice, the next guest gets the first free seat.
  await expect(page.getByText('Tap a guest for seat 1.')).toBeVisible()
  await button(page, /^Seat Ben/).click()
  await tab(page, 'At this table (2)').click()
  await expect(button(page, 'Take Ada off seat 4')).toBeVisible()
  await expect(button(page, 'Take Ben off seat 1')).toBeVisible()
  await page.goBack()
  await expect(drawn(page, 'plan-table Table 1')).toContainText('2/10')
  await page.goBack()
  await expect(page.getByText('1 guest coming without a seat.')).toBeVisible()

  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await signIn(desk, venue.staff)
  await desk.waitForURL(`**${venue.home}**`)
  await desk.goto(`${venue.home}/weddings/${made.wedding}`)
  await expect(desk.getByRole('list', { name: 'Seats at Table 1' }).getByRole('listitem')).toHaveText(['Seat 1: Ben', 'Seat 4: Ada'])
  await expect(desk.getByText('Long, 0 of 8 seats taken')).toBeVisible()

  // Both drawings are to scale: the same share of the room, in the same place.
  await button(page, /^Room plan\. /).click()
  await expect(drawn(page, 'plan-room')).toBeVisible()
  // The browser's own measurement, because Playwright's is wrong for a turned SVG shape.
  const measure = (view: Page, id: string) =>
    view.getByTestId(id).filter({ visible: true }).last().evaluate((node) => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return { x, y, width, height }
    })
  const share = async (view: Page, roomId: string, tableId: (label: string) => string) => {
    const room = await measure(view, roomId)
    const result: number[] = []
    for (const label of ['Table 1', 'Table 2']) {
      const box = await measure(view, tableId(label))
      result.push(
        (box.x + box.width / 2 - room.x) / room.width, (box.y + box.height / 2 - room.y) / room.height,
        box.width / room.width, box.height / room.height,
      )
    }
    return result
  }
  // Table 2 is turned by 30°, so it takes up more of the room each way.
  const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)]
  const expected = [
    3 / 12, 5 / 20, 1.8 / 12, 1.8 / 20,
    8 / 12, 5 / 20, (0.9 * cos + 2.4 * sin) / 12, (0.9 * sin + 2.4 * cos) / 20,
  ]
  const phone = await share(page, 'plan-room', (label) => `plan-shape ${label}`)
  const office = await share(desk, 'walls', (label) => `table ${label}`)
  expected.forEach((value, index) => {
    expect(Math.abs(phone[index]! - value), `phone ${index}`).toBeLessThan(0.01)
    expect(Math.abs(office[index]! - value), `venue ${index}`).toBeLessThan(0.01)
  })
  await desk.close()
})

test('when both partners edit at once, the later save is refused', async ({ page, browser }) => {
  await twoTables()
  const other = await browser.newPage({ viewport: phone })
  await Promise.all([openPlan(page), openPlan(other, await makePartner(venue.id, made.wedding))])
  await Promise.all([openEditor(page), openEditor(other)])
  await openTable(page, 'Table 1')
  await button(page, 'Down').click()
  await openTable(other, 'Table 1')
  await button(other, 'Up').click()

  await button(page, 'Save plan').click()
  await expect(button(page, 'Arrange tables')).toBeVisible()
  const saved = await places()
  await button(other, 'Save plan').click()
  await expect(other.getByRole('alert')).toContainText('The room plan has changed since you opened it, perhaps by your partner.')
  expect(await places()).toEqual(saved)

  // Leaving asks first, and the editor then opens with the partner's plan.
  await other.goBack()
  await button(other, 'Keep editing').click()
  await expect(button(other, 'Save plan')).toBeVisible()
  await other.goBack()
  await button(other, 'Leave without saving').click()
  await openEditor(other)
  await openTable(other, 'Table 1')
  await expect(other.getByText('5.5 m from the top wall')).toBeVisible()

  // Seats: both try to seat the same guest.
  await other.goBack()
  await tab(page, 'List').click()
  await tab(other, 'List').click()
  await button(page, /^Table 1:/).click()
  await button(other, /^Table 2:/).click()
  await expect(button(other, /^Seat Test guest/)).toBeVisible()
  await other.route('**/rest/v1/**', (route) => route.abort())
  await button(page, /^Seat Test guest/).click()
  await tab(page, 'At this table (1)').click()
  await expect(button(page, 'Take Test guest off seat 1')).toBeVisible()
  await button(other, /^Seat Test guest/).click()
  await expect(other.getByText('This guest’s seat has just changed')).toBeVisible()
  await other.unroute('**/rest/v1/**')
  const { data } = await admin.from('seat_assignments').select('layout_tables (label)').eq('guest_id', made.guest).single().throwOnError()
  expect(data.layout_tables.label).toBe('Table 1')
  await other.close()
})

test('problems and warnings are shown to everyone they concern', async ({ page, browser }) => {
  const ids = await twoTables()
  await admin
    .from('seat_assignments')
    .insert({ venue_id: venue.id, wedding_id: made.wedding, guest_id: made.guest, layout_table_id: ids['Table 1']!, seat_number: 1 })
    .throwOnError()
  // The venue makes the room smaller, so Table 2 no longer fits.
  await admin.from('rooms').update({ width_mm: 8000 }).eq('id', types.room).throwOnError()
  await openPlan(page)
  await expect(page.getByRole('alert')).toHaveText('Table 2 doesn’t fit inside the room.')
  const desk = await browser.newPage()
  await signIn(desk, venue.admin)
  await desk.waitForURL(`**${venue.home}**`)
  await desk.goto(`${venue.home}/weddings/${made.wedding}`)
  await expect(desk.getByText('Table 2 doesn’t fit inside the room.')).toBeVisible()
  await desk.close()
  await page.goBack()
  await expect(page.getByText('your room plan needs fixing')).toBeVisible()
  await button(page, 'Fix the plan').click()

  await openEditor(page)
  await openTable(page, 'Table 2')
  await page.getByRole('radio', { name: '2 m', exact: true }).click()
  await button(page, 'Left').click()
  await openTable(page, 'Table 1')
  await button(page, 'Remove Table 1').click()
  await button(page, 'Save plan').click()
  await expect(page.getByText('1 guest is seated at a table you removed.')).toBeVisible()
  expect(await places()).toHaveLength(2)
  await button(page, 'Save anyway').click()
  await expect(button(page, 'Arrange tables')).toBeVisible()
  expect(await places()).toHaveLength(1)

  // Once the numbers are final, the plan can only be read.
  await admin.from('weddings').update({ status: 'finalised' }).eq('id', made.wedding).throwOnError()
  await page.goto('http://localhost:3102')
  await button(page, /^Room plan\. /).click()
  await expect(page.getByText('Tap a table to see who sits there.')).toBeVisible()
  await expect(button(page, 'Arrange tables')).toHaveCount(0)
  await tab(page, 'List').click()
  await button(page, 'Table 2: 0 of 8 seats taken').click()
  await expect(page.getByText('8. Empty')).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Add guests/ })).toHaveCount(0)
})

test('on a small phone, each view has most of the screen, and nothing is cut off', async ({ page }) => {
  await placeTables(venue.id, made.wedding, Array.from({ length: 20 }, (_, index) => ({
    type: index < 14 ? types.round : types.long, label: `Table ${index + 1}`, x: 2000 + (index % 4) * 2700, y: 3000 + Math.floor(index / 4) * 3000,
  })))
  await admin.from('rooms').update({ max_seated_guests: 200 }).eq('id', types.room).throwOnError()
  const { data: guest } = await admin.from('guests').select('household_id').eq('id', made.guest).single().throwOnError()
  await admin
    .from('guests')
    .insert(Array.from({ length: 30 }, (_, index) => ({
      venue_id: venue.id, wedding_id: made.wedding, household_id: guest.household_id, name: `Guest ${index}`, rsvp: 'attending', position: index + 1,
    })))
    .throwOnError()
  const height = async (id: string) => (await drawn(page, id).boundingBox())!.height
  /** A finger can reach these without scrolling. */
  const reachable = async (...names: (string | RegExp)[]) => {
    for (const name of names) await expect(button(page, name)).toBeInViewport({ ratio: 1 })
  }
  await openPlan(page)
  expect(await height('plan')).toBeGreaterThan(phone.height * 0.6)
  await reachable('Arrange tables', 'Zoom in')
  await tab(page, 'List').click()
  expect(await height('plan-list')).toBeGreaterThan(phone.height * 0.6)

  await button(page, 'Arrange tables').click()
  await expect(button(page, 'Save plan')).toBeVisible()
  expect(await height('plan')).toBeGreaterThan(phone.height * 0.5)
  await reachable('Save plan', 'Zoom in')
  const before = await height('plan')
  const place = await middle(page, 'Table 15')
  await page.mouse.click(place.x, place.y)
  await reachable('Turn left', 'Turn right', 'Edit')
  await button(page, 'Edit').click()
  await reachable('All tables', 'Save plan')
  await tab(page, 'Plan').click()
  // Choosing a table doesn't resize the plan, so nothing jumps in a drag.
  expect(await height('plan')).toBe(before)
  await page.goBack()

  await tab(page, 'List').click()
  await button(page, /^Table 1:/).click()
  await expect(button(page, 'Seat Guest 0, Test family')).toBeInViewport({ ratio: 1 })
  expect(await height('waiting-list')).toBeGreaterThan(phone.height * 0.6)
  // Filling a table leads on to the next one.
  await admin.from('table_types').update({ seats: 1 }).eq('id', types.round).throwOnError()
  await button(page, 'Seat Guest 0, Test family').click()
  await button(page, 'Next: Table 2').click()
  await expect(tab(page, 'At this table (0)')).toBeVisible()
  await expect(button(page, 'Seat Guest 1, Test family')).toBeVisible()
})
