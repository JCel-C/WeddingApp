import AxeBuilder from '@axe-core/playwright'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { addGuests, admin, guestLink, makePartner, makeRoom, makeVenue, makeWedding, placeTables, signIn, tokenFor, type TestVenue } from './helpers'

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

/** A date at the venue, some days from today. Swedish dates are written year-month-day. */
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Africa/Johannesburg' })
const scan = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const fits = async (page: Page) => {
  await page.setViewportSize({ width: 360, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.setViewportSize({ width: 1280, height: 720 })
}
const item = (change = {}) => ({
  name: 'Napkins', category: 'linen', basis: 'guest', amount: 1, per: 1, sparePercent: 0, supplier: 'Example Linen', orderDaysBefore: 14, ...change,
})

async function caller(request: APIRequestContext, email: string, base: string) {
  const headers = { Authorization: `Bearer ${await tokenFor(email)}` }
  return async (method: string, path: string, data: object = {}) => {
    const response = await request.fetch(`/api/venues/${base}${path}`, { method, data, headers })
    return { status: response.status(), body: (await response.json()) as { id: string; added?: number; error?: string } }
  }
}
const listOf = async (wedding: string) =>
  (await admin.from('wedding_supplies').select('id, name, status, ordered_quantity, version').eq('wedding_id', wedding).order('name').throwOnError()).data

test('the admin sets up usual supplies, and a wedding’s list follows its guests and warns after ordering', async ({ page }) => {
  // Older than the usual list, so it starts without one.
  const made = await makeWedding(venue.id)
  await admin.from('weddings').update({ wedding_date: day(10) }).eq('id', made.wedding).throwOnError()

  await signIn(page, venue.admin)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.goto(`${venue.home}/admin`)
  await page.getByRole('link', { name: 'Usual supplies' }).click()
  await page.getByRole('link', { name: 'Add supply' }).click()
  await page.getByLabel('What is it?').fill('Napkins')
  await page.getByLabel('Category').selectOption('Linen')
  await page.getByLabel('Spare, in %').fill('ten')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter the spares as a whole number from 0 to 100.')).toBeVisible()
  await page.getByLabel('Spare, in %').fill('10')
  await expect(page.getByText('For example, with 100 guests coming: 110.')).toBeVisible()
  await page.getByLabel('Supplier (optional)').fill('Example Linen')
  await scan(page)
  await fits(page)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(`${venue.home}/supplies`)
  await expect(page.getByText('Linen · 1 for every guest, plus 10% spare · from Example Linen · order 14 days before')).toBeVisible()

  // The dashboard says which wedding has no list.
  await page.goto(venue.home)
  const attention = page.getByRole('list', { name: 'Needs attention' })
  await attention.getByRole('link', { name: /^No supply list yet/ }).click()
  await expect(page.getByText('Not on this wedding’s list: Napkins.')).toBeVisible()
  await page.getByRole('button', { name: 'Add it' }).click()
  const linen = page.getByRole('list', { name: 'Linen' })
  // One guest and a tenth, rounded up. It should have been ordered 4 days ago.
  await expect(linen).toContainText('2 needed')
  await expect(linen).toContainText('Late to order')
  await expect(page.getByText('Not on this wedding’s list')).toHaveCount(0)
  await scan(page)

  await page.goto(venue.home)
  await attention.getByRole('link', { name: /^1 supply late to order/ }).click()
  await page.getByRole('button', { name: 'Mark as ordered: Napkins' }).click()
  const order = page.getByRole('region', { name: 'Mark as ordered: Napkins' })
  await expect(order.getByLabel('How many were ordered, in total')).toHaveValue('2')
  await scan(page)
  await order.getByRole('button', { name: 'Save' }).click()
  await expect(linen).toContainText('Ordered: 2.')
  // Ordered things can't be removed by a slip.
  await expect(page.getByRole('button', { name: 'Remove Napkins' })).toHaveCount(0)

  // Nine more guests say yes.
  await addGuests(venue.id, made.wedding, Array.from({ length: 9 }, (_, index) => ({ name: `Guest ${index}` })))
  await page.goto(venue.home)
  await expect(attention.getByRole('link', { name: /late to order/ })).toHaveCount(0)
  await attention.getByRole('link', { name: /^Too few ordered of 1 supply/ }).click()
  await expect(linen).toContainText('Ordered 2, now need 11.')
  await fits(page)
  await scan(page)
  await page.getByRole('button', { name: 'Change order: Napkins' }).click()
  await page.getByLabel('How many were ordered, in total').fill('12')
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(linen).toContainText('Ordered: 12.')
  await page.getByRole('button', { name: 'Mark as arrived: Napkins' }).click()
  await page.getByRole('button', { name: 'Save' }).first().click()
  await expect(linen).toContainText('Arrived: 12.')

  // Something only this wedding needs, at a fixed number.
  await page.getByLabel('What is it?').fill('Fire pit')
  await page.getByLabel('The quantity follows').selectOption('fixed')
  await expect(page.getByLabel('Spare, in %')).toHaveCount(0)
  await page.getByLabel('How many', { exact: true }).fill('3')
  await page.getByRole('button', { name: 'Save' }).last().click()
  await expect(page.getByRole('list', { name: 'Furniture' })).toContainText('3 needed')
  await expect(page.getByLabel('What is it?')).toHaveValue('')

  await page.goto(`${venue.home}/weddings/${made.wedding}`)
  await page.getByRole('link', { name: 'Supplies and orders' }).click()
  await expect(page.getByRole('heading', { name: 'Supplies', level: 1 })).toBeVisible()
})

test('a new wedding starts with its own copy, which later changes to the usual list don’t touch', async ({ request }) => {
  const usual = await caller(request, venue.admin, venue.id)
  const id = (await usual('POST', '/supplies', { data: item() })).body.id
  const made = await makeWedding(venue.id)
  const [line] = await listOf(made.wedding)
  expect(line).toMatchObject({ name: 'Napkins', status: 'to_order' })
  const call = await caller(request, venue.staff, `${venue.id}/weddings/${made.wedding}`)

  expect((await call('PUT', `/supplies/${line!.id}/order`, { version: 1, status: 'ordered', orderedQuantity: null })).status).toBe(400)
  // Two people at the same moment: one wins, and the other must look again.
  const both = await Promise.all(
    [5, 6].map((orderedQuantity) => call('PUT', `/supplies/${line!.id}/order`, { version: 1, status: 'ordered', orderedQuantity })),
  )
  expect(both.map((reply) => reply.status).sort()).toEqual([200, 409])
  expect((await call('PUT', `/supplies/${line!.id}`, { version: 1, data: item() })).status).toBe(409)
  expect((await call('DELETE', `/supplies/${line!.id}`)).body.error).toContain('already ordered')

  expect((await usual('PUT', `/supplies/${id}`, { version: 1, data: item({ name: 'Paper napkins' }) })).status).toBe(200)
  expect((await usual('PUT', `/supplies/${id}`, { version: 1, data: item() })).status).toBe(409)
  expect((await call('POST', '/supplies/usual')).body.added).toBe(0)
  await usual('POST', '/supplies', { data: item({ name: 'Chairs', category: 'furniture' }) })
  // Pressed twice at once, added once.
  const added = await Promise.all([call('POST', '/supplies/usual'), call('POST', '/supplies/usual')])
  expect(added.map((reply) => reply.body.added).sort()).toEqual([0, 1])
  expect((await usual('DELETE', `/supplies/${id}`)).status).toBe(200)
  expect((await listOf(made.wedding)).map(({ name, status }) => [name, status])).toEqual([['Chairs', 'to_order'], ['Napkins', 'ordered']])

  // Most orders are made after the final numbers are in.
  await admin.from('weddings').update({ status: 'finalised' }).eq('id', made.wedding).throwOnError()
  const [chairs] = await listOf(made.wedding)
  expect((await call('PUT', `/supplies/${chairs!.id}/order`, { version: 1, status: 'arrived', orderedQuantity: 9 })).status).toBe(200)

  const boss = await caller(request, venue.admin, `${venue.id}/weddings/${made.wedding}`)
  expect((await boss('POST', '/export')).body).toMatchObject({ supplies: [{ name: 'Chairs', orderedQuantity: 9 }, { name: 'Napkins' }] })
  expect((await boss('DELETE', '', { coupleNames: 'Zola & Kim' })).status).toBe(200)
  expect(await listOf(made.wedding)).toEqual([])
})

test('no other venue or wedding, and no couple or guest, reaches the list', async ({ page, request }) => {
  const other = await makeVenue()
  try {
    const usual = (await (await caller(request, venue.admin, venue.id))('POST', '/supplies', { data: item() })).body.id
    const [made, second, theirs] = [await makeWedding(venue.id), await makeWedding(venue.id), await makeWedding(other.id)]
    const partner = await makePartner(venue.id, made.wedding)
    const [line] = await listOf(made.wedding)
    const tries = [
      await caller(request, other.admin, `${other.id}/weddings/${theirs.wedding}`),
      await caller(request, other.admin, `${other.id}/weddings/${made.wedding}`),
      await caller(request, other.admin, `${venue.id}/weddings/${made.wedding}`),
      await caller(request, venue.staff, `${venue.id}/weddings/${second.wedding}`),
      await caller(request, partner, `${venue.id}/weddings/${made.wedding}`),
    ]
    for (const call of tries) {
      expect((await call('PUT', `/supplies/${line!.id}`, { version: 1, data: item({ name: 'Taken' }) })).status).toBe(404)
      expect((await call('PUT', `/supplies/${line!.id}/order`, { version: 1, status: 'arrived', orderedQuantity: 1 })).status).toBe(404)
      expect((await call('DELETE', `/supplies/${line!.id}`)).status).toBe(404)
    }
    const theirUsual = await caller(request, other.admin, other.id)
    expect((await theirUsual('PUT', `/supplies/${usual}`, { version: 1, data: item() })).status).toBe(404)
    expect((await theirUsual('DELETE', `/supplies/${usual}`)).status).toBe(404)
    expect(await listOf(made.wedding)).toEqual([line])
    expect(await listOf(theirs.wedding)).toEqual([])

    const guest = await request.get((await guestLink(request, made.wedding, partner)).path)
    expect(await guest.text()).not.toMatch(/Napkins|Example Linen/)
    // Staff run the lists, but only admins set up the usual one.
    await signIn(page, venue.staff)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await page.goto(`${venue.home}/weddings/${made.wedding}/supplies`)
    await expect(page.getByRole('list', { name: 'Linen' })).toContainText('Napkins')
    await page.goto(`${venue.home}/supplies`)
    await expect(page).toHaveURL(venue.home)
    expect((await page.goto(`${venue.home}/weddings/${theirs.wedding}/supplies/sheet`))!.status()).toBe(404)
  } finally {
    await other.remove()
  }
})

test('the supply sheet prints in black and white on A4, with nothing cut off', async ({ page }) => {
  const made = await makeWedding(venue.id)
  const types = await makeRoom(venue.id, made.wedding)
  await placeTables(venue.id, made.wedding, [{ type: types.round, label: 'Table 1', x: 5000, y: 5000 }])
  const categories = ['furniture', 'linen', 'tableware', 'flowers', 'decor', 'drinks', 'food', 'equipment', 'other']
  await admin
    .from('wedding_supplies')
    .insert(
      Array.from({ length: 45 }, (_, index) => ({
        venue_id: venue.id, wedding_id: made.wedding, category: categories[index % 9]!, amount: index === 0 ? 10_000 : 3,
        name: index === 0 ? 'Unbroken'.repeat(12) : `Item ${index}`, supplier: index === 0 ? 'Supplier'.repeat(12) : '',
        basis: index % 2 ? 'table' : 'guest', order_days_before: index, status: index === 1 ? 'ordered' : 'to_order',
        ordered_quantity: index === 1 ? 1 : null,
      })),
    )
    .throwOnError()
  await signIn(page, venue.staff)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  const width = Math.floor((186 / 25.4) * 96)
  await page.setViewportSize({ width, height: 1000 })
  await page.goto(`${venue.home}/weddings/${made.wedding}/supplies`)
  await page.getByRole('link', { name: 'Supply sheet to print' }).click()
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible()
  await scan(page)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
  for (const text of ['Zola & Kim', '4 May 2030', 'As it stood on', '1 guest coming to the reception and 1 table', '2 too few']) {
    await expect(page.locator('main')).toContainText(text)
  }
  const found = await page.evaluate((paper) => {
    const cells = [...document.querySelectorAll('main table table :is(td, th)')]
    return {
      cut: cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent),
      outside: cells.filter((cell) => cell.getBoundingClientRect().right > paper).length,
      colours: [...new Set(cells.map((cell) => getComputedStyle(cell).color))],
    }
  }, width)
  expect(found).toEqual({ cut: [], outside: 0, colours: ['rgb(0, 0, 0)'] })
  const pdf = await page.pdf({ preferCSSPageSize: true, path: process.env.SHOTS && `${process.env.SHOTS}/supplies.pdf` })
  expect(pdf.toString('latin1')).toMatch(/\/MediaBox \[0 0 59[45](\.\d+)? 84[12](\.\d+)?\]/)
})
