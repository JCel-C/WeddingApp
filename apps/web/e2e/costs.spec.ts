import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, seededPassword, signIn, tokenFor, type TestVenue } from './helpers'

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
})
test.afterEach(() => venue.remove())

/** A date at the venue, some days from today. Swedish dates are written year-month-day. */
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Africa/Johannesburg' })
const scan = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

/** Calls the costs routes as one person. */
async function caller(request: APIRequestContext, email: string, at = venue.id, wedding = made.wedding) {
  const headers = { Authorization: `Bearer ${await tokenFor(email)}` }
  return async (method: string, path: string, data: object = {}) => {
    const response = await request.fetch(`/api/venues/${at}/weddings/${wedding}${path}`, { method, data, headers })
    return { status: response.status(), body: (await response.json()) as { id: string; error?: string } }
  }
}
const hire = (change = {}) => ({ data: { description: 'Venue hire', quantity: 1, unitPriceCents: 10_000, dueDate: null, ...change } })
const pay = (amountCents: number, change = {}) => ({ id: randomUUID(), amountCents, method: 'cash', paidOn: day(0), reference: '', ...change })
const counted = async () =>
  (await admin.from('wedding_payments').select('amount_cents').eq('wedding_id', made.wedding).is('cancelled_at', null).throwOnError()).data
    .map((row) => row.amount_cents)
    .sort((a, b) => a - b)

test('the venue adds a cost and a part payment, and the couple sees both on their phone', async ({ page, browser, request }) => {
  const partner = await makePartner(venue.id, made.wedding)
  await signIn(page, venue.admin)
  await expect(page.getByRole('heading', { name: 'Weddings' })).toBeVisible()
  await page.goto(`${venue.home}/weddings/${made.wedding}`)
  await expect(page.getByText('No costs yet.')).toBeVisible()
  await page.getByRole('link', { name: 'Add costs' }).click()
  await expect(page.getByRole('heading', { name: 'Costs', level: 1 })).toBeVisible()

  // Refused, with a clear reason, instead of guessed.
  await page.getByLabel('What is it for?').fill('Dinner')
  await page.getByLabel('How many').fill('40')
  await page.getByLabel('Price for each, in rand').fill('1.500')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter a price, such as 12500 or 12500.50.')).toBeVisible()
  await page.getByLabel('Price for each, in rand').fill('650,50')
  await expect(page.getByText('Total: R26 020.00')).toBeVisible()
  await page.getByLabel('Due date (optional)').fill(day(-1))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Dinner' })).toBeVisible()
  await expect(page.getByText('R26 020.00 late')).toBeVisible()
  await expect(page.getByLabel('What is it for?')).toHaveValue('')

  await page.getByRole('button', { name: 'Record a payment: Dinner' }).click()
  const form = page.getByRole('region', { name: 'Record a payment: Dinner' })
  await expect(form.getByLabel('Amount, in rand')).toHaveValue(/26.020\.00/)
  await form.getByLabel('Amount, in rand').fill('30000')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByText('That is more than is still owed for this cost.')).toBeVisible()
  await scan(page)
  await form.getByLabel('Amount, in rand').fill('R10 000')
  await form.getByLabel('Reference (optional)').fill('EFT 123')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText('R16 020.00 late')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Payments for Dinner' })).toContainText('(EFT 123)')
  // It has a payment, so it can't be deleted any more.
  await expect(page.getByRole('button', { name: 'Delete cost' })).toHaveCount(0)
  await page.setViewportSize({ width: 360, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  const phone = await browser.newPage({ viewport: { width: 360, height: 640 } })
  await phone.goto('http://localhost:3102')
  await phone.getByLabel('Email').fill(partner)
  await phone.getByLabel('Password').fill(seededPassword)
  await phone.getByRole('button', { name: 'Sign in' }).click()
  await expect(phone.getByRole('heading', { name: 'Next to pay' })).toBeVisible()
  await expect(phone.getByText('R16 020.00, was due')).toBeVisible()
  await phone.getByRole('button', { name: 'Costs', exact: true }).click()
  await expect(phone.getByLabel('Total: R26 020.00')).toBeVisible()
  await expect(phone.getByLabel('Paid: R10 000.00')).toBeVisible()
  await expect(phone.getByLabel('Still owed: R16 020.00')).toBeVisible()
  await expect(phone.getByText(/Paid R10\s000\.00 on .*, bank transfer \(EFT 123\)/)).toBeVisible()

  // Cancelling keeps the payment in the list, and the couple sees it without reloading.
  await page.getByRole('button', { name: /^Cancel payment/ }).click()
  await page.getByLabel('Why?').fill('Wrong wedding')
  await page.getByRole('region', { name: /^Cancel payment/ }).getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Cancelled: Wrong wedding')).toBeVisible()
  await expect(page.getByText('R26 020.00 late')).toBeVisible()
  await expect(phone.getByLabel('Still owed: R26 020.00')).toBeVisible({ timeout: 15_000 })
  await expect(phone.getByText(/Cancelled payment: R10\s000\.00 .*Wrong wedding/)).toBeVisible()
  await phone.close()

  // Guests never see costs.
  const guest = await request.get((await guestLink(request, made.wedding, partner)).path)
  expect(await guest.text()).not.toMatch(/Dinner"|EFT 123|2602000|65050/)
})

test('the server keeps payments and costs in step', async ({ request }) => {
  const call = await caller(request, venue.staff)
  const boss = await caller(request, venue.admin)
  const { status, body } = await call('POST', '/costs', hire())
  expect(status).toBe(201)
  const cost = `/costs/${body.id}`

  // Sent twice, recorded once.
  const first = pay(6000)
  expect((await call('POST', `${cost}/payments`, first)).status).toBe(201)
  expect((await call('POST', `${cost}/payments`, first)).status).toBe(201)
  expect(await counted()).toEqual([6000])

  // Two at the same moment can't pay more than is owed.
  const both = await Promise.all([call('POST', `${cost}/payments`, pay(3000)), call('POST', `${cost}/payments`, pay(3000))])
  expect(both.map((reply) => reply.status).sort()).toEqual([201, 409])
  expect(await counted()).toEqual([3000, 6000])

  expect((await call('POST', `${cost}/payments`, pay(1, { paidOn: day(1) }))).body.error).toContain('in the future')
  expect((await call('POST', `${cost}/payments`, pay(0))).status).toBe(400)
  expect((await call('PUT', cost, { ...hire({ unitPriceCents: 8999 }), version: 1 })).body.error).toContain('already paid')
  expect((await call('PUT', cost, { ...hire({ unitPriceCents: 9000 }), version: 1 })).status).toBe(200)
  expect((await call('PUT', cost, { ...hire(), version: 1 })).body.error).toContain('Someone else changed this cost')
  expect((await call('DELETE', cost)).status).toBe(409)

  // Only an admin cancels, once, and a cancelled payment still protects the cost.
  expect((await call('POST', `/payments/${first.id}/cancel`, { reason: 'Mistake' })).status).toBe(403)
  expect((await boss('POST', `/payments/${first.id}/cancel`, { reason: '' })).status).toBe(400)
  expect((await boss('POST', `/payments/${first.id}/cancel`, { reason: 'Mistake' })).status).toBe(200)
  expect((await boss('POST', `/payments/${first.id}/cancel`, { reason: 'Again' })).status).toBe(409)
  expect(await counted()).toEqual([3000])

  // Extras still come up after the final numbers are in.
  await admin.from('weddings').update({ status: 'finalised' }).eq('id', made.wedding).throwOnError()
  const extra = await call('POST', '/costs', hire({ description: 'Extra hour' }))
  expect(extra.status).toBe(201)
  expect((await call('DELETE', `/costs/${extra.body.id}`)).status).toBe(200)

  // Payments must be downloaded before everything is deleted.
  expect((await boss('DELETE', '', { coupleNames: 'Zola & Kim' })).body.error).toContain('Download the data first')
  const copy = await boss('POST', '/export')
  expect(copy.body).toMatchObject({ costs: [{ description: 'Venue hire', payments: [{ cancelReason: 'Mistake' }, { amountCents: 3000 }] }] })
  expect((await boss('DELETE', '', { coupleNames: 'Zola & Kim' })).status).toBe(200)
  expect((await admin.from('wedding_payments').select('id').eq('venue_id', venue.id)).data).toEqual([])
})

test('costs can’t be reached through another venue or another wedding', async ({ request }) => {
  const other = await makeVenue()
  try {
    const theirs = await makeWedding(other.id)
    const second = await makeWedding(venue.id)
    const owner = await caller(request, venue.admin)
    const cost = (await owner('POST', '/costs', hire())).body.id
    const paid = pay(100)
    expect((await owner('POST', `/costs/${cost}/payments`, paid)).status).toBe(201)

    const intruder = await caller(request, other.admin, other.id, theirs.wedding)
    const neighbour = await caller(request, venue.admin, venue.id, second.wedding)
    for (const call of [intruder, neighbour]) {
      expect((await call('PUT', `/costs/${cost}`, { ...hire(), version: 1 })).status).toBe(404)
      expect((await call('DELETE', `/costs/${cost}`)).status).toBe(404)
      expect((await call('POST', `/costs/${cost}/payments`, pay(1))).status).toBe(404)
      expect((await call('POST', `/payments/${paid.id}/cancel`, { reason: 'X' })).status).toBe(404)
      // Someone else's payment number can't be reused, and doesn't pretend to be recorded.
      const own = (await call('POST', '/costs', hire())).body.id
      expect((await call('POST', `/costs/${own}/payments`, paid)).status).toBe(409)
    }
    const wrong = await caller(request, other.admin, other.id, made.wedding)
    expect((await wrong('POST', '/costs', hire())).status).toBe(404)
    expect(await counted()).toEqual([100])
  } finally {
    await other.remove()
  }
})
