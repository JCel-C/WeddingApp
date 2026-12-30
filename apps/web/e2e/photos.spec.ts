import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { admin, guestLink, makePartner, makeVenue, makeWedding, signIn, type TestVenue } from './helpers'

test.use({ contextOptions: { reducedMotion: 'reduce' } })

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

const picture = (background: string) => sharp({ create: { width: 1600, height: 1200, channels: 3, background } }).jpeg().toBuffer()
const scan = async (page: Page, state: string) => {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
}

test('guests see the venue’s photos for their own part of the day only', async ({ page, browser, request }) => {
  const { wedding } = await makeWedding(venue.id)
  const link = await guestLink(request, wedding, await makePartner(venue.id, wedding))
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/brand`)
  const example = page.frameLocator('iframe[title="Example invitation"]')
  await expect(example.getByRole('heading', { level: 1, name: 'Zola & Kim' })).toBeVisible()
  const photos = example.getByRole('region', { name: 'The day' }).locator('img')
  await expect(photos).toHaveCount(0)

  for (const [index, [label, colour]] of ([['Ceremony photo', '#336699'], ['Reception photo', '#996633']] as const).entries()) {
    await page.getByLabel(label).setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await picture(colour) })
    // The example shows it too.
    await expect(photos).toHaveCount(index + 1)
  }
  // A colour that isn't saved shows in the example only.
  await page.getByLabel('Main colour', { exact: true }).fill('#0a5c36')
  await expect(example.getByRole('link', { name: 'Reply', exact: true })).toHaveCSS('background-color', 'rgb(10, 92, 54)')
  await scan(page, 'brand page')

  const { data: brand } = await admin.from('venue_branding').select().eq('venue_id', venue.id).single().throwOnError()
  expect(brand.primary_colour).not.toBe('#0a5c36')
  const [ceremony, reception] = [brand.ceremony_photo_path!, brand.reception_photo_path!]
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' })
  const guest = await context.newPage()
  /** Which photos are anywhere in the page, even out of sight. */
  const sees = async (invited_to: string) => {
    await admin.from('households').update({ invited_to }).eq('id', link.householdId).throwOnError()
    await guest.goto(link.path)
    const html = await guest.content()
    return [html.includes(ceremony), html.includes(reception)]
  }
  expect(await sees('both')).toEqual([true, true])
  await expect(guest.getByRole('region', { name: 'The day' }).locator('img')).toHaveCount(2)
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await scan(guest, 'with photos')
  expect(await sees('ceremony')).toEqual([true, false])
  expect(await sees('reception')).toEqual([false, true])

  // The ceremony is in a church, so the venue's photo of its own chapel would be wrong.
  await admin
    .from('invitation_cards')
    .insert({ venue_id: venue.id, wedding_id: wedding, message: '', address: '1 Church Street', reception_time: '17:30' })
    .throwOnError()
  expect(await sees('both')).toEqual([false, true])
  await context.close()

  await page.getByRole('button', { name: 'Remove ceremony photo' }).click()
  await expect(photos).toHaveCount(1)
  await expect.poll(async () => (await admin.storage.from('venue-assets').list(venue.id)).data?.length).toBe(1)
})

test('the countdown counts to the day, and is gone afterwards', async ({ page, request }) => {
  const { wedding } = await makeWedding(venue.id)
  const link = await guestLink(request, wedding, await makePartner(venue.id, wedding))
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date())
  const later = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
  const countdown = page.getByRole('region', { name: 'Countdown' })
  for (const [days, words] of [[12, '12 days to go'], [1, 'Tomorrow'], [0, 'Today']] as const) {
    await admin.from('weddings').update({ wedding_date: later(days), rsvp_deadline: null }).eq('id', wedding).throwOnError()
    await page.goto(link.path)
    await expect(countdown).toHaveText(words)
  }
  await admin.from('weddings').update({ wedding_date: later(-1) }).eq('id', wedding).throwOnError()
  await page.goto(link.path)
  await expect(page.getByRole('heading', { level: 1, name: 'Zola & Kim' })).toBeVisible()
  await expect(countdown).toHaveCount(0)
})

test('only the venue’s admins can open its example invitation', async ({ page, browser }) => {
  const other = await makeVenue()
  try {
    const example = `/invitation-preview/${venue.home.split('/').at(-1)}`
    await page.goto(example)
    await expect(page).toHaveURL('/sign-in')
    await signIn(page, venue.staff)
    await expect(page).toHaveURL(venue.home)
    await page.goto(example)
    await expect(page).toHaveURL(venue.home)
    const stranger = await browser.newPage()
    await signIn(stranger, other.admin)
    await expect(stranger).toHaveURL(other.home)
    expect((await stranger.goto(example))!.status()).toBe(404)
    await stranger.close()
  } finally {
    await other.remove()
  }
})
