import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, seededPassword, tokenFor, type TestVenue } from './helpers'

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
})
test.afterEach(() => venue.remove())

const scan = async (page: Page, state: string) => {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
}
const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

test('the couple writes their invitation, previews it, and a guest reads every word', async ({ page, context, request }) => {
  await page.goto(phone)
  await page.getByLabel('Email').fill(partner)
  await page.getByLabel('Password').fill(seededPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Invitation. Not written yet.' }).click()

  await page.getByLabel('Your message').fill('Come & dance <b>with us</b>.\nWe can’t wait.')
  await page.getByLabel('Start time').fill('3')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter each time like 15:00.')).toBeVisible()
  await page.getByLabel('Start time').fill('3pm')
  await page.getByLabel('Address', { exact: true }).fill('1 Oak Road, Paarl & Valley')
  await page.getByLabel('What to wear').fill('Garden formal')
  await page.getByRole('button', { name: 'Add to the programme' }).click()
  await page.getByLabel('Time 1').fill('15h00')
  await page.getByLabel('What happens 1').fill('Ceremony')
  await page.getByRole('button', { name: 'Add to the programme' }).click()
  await page.getByLabel('Time 2').fill('18:30')
  await page.getByLabel('What happens 2').fill('Dinner')
  // An empty line is left out.
  await page.getByRole('button', { name: 'Add to the programme' }).click()
  await page.getByLabel('Good to know').fill('Park at the gate.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Your guests see it')).toBeVisible()
  // A second save in one visit works too.
  await page.getByLabel('What to wear').fill('Black tie')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Your guests see it')).toBeVisible()

  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: 'See it as a guest' }).click()
  const preview = await opened
  await expect(preview.getByRole('heading', { name: 'This is a preview' })).toBeVisible()
  await expect(preview.getByText('Black tie')).toBeVisible()
  await expect(preview.locator('body')).not.toContainText('Test guest')
  await expect(preview.getByRole('button')).toHaveCount(0)
  await preview.close()

  const { path } = await guestLink(request, made.wedding, partner)
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: 'Zola & Kim' })).toBeVisible()
  await expect(page.getByText('Dear Test guest')).toBeVisible()
  await expect(page.getByText('Come & dance <b>with us</b>.')).toBeVisible()
  await expect(page.getByText('15:00 on Saturday')).toBeVisible()
  await expect(page.getByRole('region', { name: 'The day' }).getByRole('listitem')).toHaveText(['15:00Ceremony', '18:30Dinner'])
  await expect(page.getByText('Park at the gate.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open in Maps' })).toHaveAttribute('href', /query=1%20Oak%20Road%2C%20Paarl%20%26%20Valley$/)
  await fits(page)
  await scan(page, 'full invitation')
  await page.getByRole('link', { name: 'Reply' }).click()
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeInViewport()

  const file = await request.get(`${path}/calendar`)
  expect(file.headers()['content-type']).toContain('text/calendar')
  expect(await file.text()).toContain('DTSTART;TZID=Africa/Johannesburg:20300504T150000')
  expect((await request.get('/i/nonsense/calendar')).status()).toBe(404)
})

test('an invitation without details leaves no gaps, and any names and colours stay readable', async ({ page, request }) => {
  const { path } = await guestLink(request, made.wedding, partner)
  await page.goto(path)
  await expect(page.getByText('You’re invited to our wedding.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'The day' }).getByRole('heading')).toHaveText(['Where'])
  await expect(page.getByRole('link', { name: 'Open in Maps' })).toHaveCount(0)

  for (const names of ['Zola & Kim', 'Bartholomew-Christopher & Maximilianna', 'Sandy Anderson', 'Thandi Nkosi and Marco van der Westhuizen']) {
    await admin.from('weddings').update({ couple_names: names }).eq('id', made.wedding).throwOnError()
    for (const [primary_colour, accent_colour, font] of [['#ffe066', '#ffffff', 'montserrat'], ['#7a2e3a', '#c9a227', 'playfair']] as const) {
      await admin.from('venue_branding').update({ primary_colour, accent_colour, font }).eq('venue_id', venue.id).throwOnError()
      await page.goto(path)
      await fits(page)
      const title = page.getByRole('heading', { level: 1 })
      expect(await title.evaluate((node) => node.scrollWidth <= node.clientWidth), names).toBe(true)
      await scan(page, `${names} ${primary_colour}`)
    }
  }
})

test('a preview link is only a preview, and stops working when altered', async ({ request }) => {
  const headers = { Authorization: `Bearer ${await tokenFor(partner)}` }
  const response = await request.get(`/api/weddings/${made.wedding}/invitation/preview`, { headers })
  const { path } = (await response.json()) as { path: string }
  expect((await request.get(path)).status()).toBe(200)
  const token = path.split('/').at(-1)!
  // It isn't a guest's link, and a guest's link isn't a preview.
  expect((await request.get(`/i/${token}`)).status()).toBe(404)
  const guest = (await guestLink(request, made.wedding, partner)).path.split('/').at(-1)!
  expect((await request.get(`/i/preview/${guest}`)).status()).toBe(404)
  // A later end time doesn't match the signature.
  const bytes = Buffer.from(token, 'base64url')
  bytes.writeUInt32BE(bytes.readUInt32BE(16) + 600, 16)
  expect((await request.get(`/i/preview/${bytes.toString('base64url')}`)).status()).toBe(404)
  expect((await request.get(path)).headers()['x-robots-tag']).toContain('noindex')
})

test('one partner can’t overwrite the other’s newer words', async ({ request }) => {
  const headers = { Authorization: `Bearer ${await tokenFor(partner)}` }
  const data = { message: 'First', startTime: null, address: '', receptionTime: null, receptionAddress: '', dressCode: '', programme: [], note: '' }
  const save = (version: number, change = {}) =>
    request.put(`/api/weddings/${made.wedding}/invitation`, { headers, data: { version, data: { ...data, ...change } } })
  const both = await Promise.all([save(0), save(0, { message: 'Second' })])
  expect(both.map((reply) => reply.status()).sort()).toEqual([200, 409])
  expect((await save(1, { message: 'Newer' })).status()).toBe(200)
  expect((await save(1, { message: 'Older' })).status()).toBe(409)
  expect((await save(2, { startTime: '3pm' })).status()).toBe(400)
  const { data: row } = await admin.from('invitation_cards').select('message, version').eq('wedding_id', made.wedding).single()
  expect(row).toEqual({ message: 'Newer', version: 2 })
  // The venue's copy of the wedding's data has it too.
  const copy = await request.post(`/api/venues/${venue.id}/weddings/${made.wedding}/export`, {
    headers: { Authorization: `Bearer ${await tokenFor(venue.admin)}` },
  })
  expect(await copy.json()).toMatchObject({ invitationCard: { message: 'Newer', programme: [] } })
})
