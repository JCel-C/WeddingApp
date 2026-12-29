import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { admin, makePartner, makeVenue, makeWedding, signIn, type TestVenue } from './helpers'

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Africa/Johannesburg' })

test('the venue lands on what needs attention, what comes next and what is owed', async ({ page }) => {
  const [soon, past] = [await makeWedding(venue.id), await makeWedding(venue.id)]
  await makePartner(venue.id, soon.wedding)
  await admin.from('weddings').update({ couple_names: 'Ada & Ben', wedding_date: day(3) }).eq('id', soon.wedding).throwOnError()
  await admin
    .from('weddings')
    .update({ couple_names: 'Cleo & Dan', wedding_date: day(-30), status: 'finalised' })
    .eq('id', past.wedding)
    .throwOnError()
  const cost = { venue_id: venue.id, description: 'Hire', quantity: 1 }
  await admin
    .from('wedding_costs')
    .insert([
      { ...cost, wedding_id: soon.wedding, unit_price_cents: 100_000, due_date: day(1) },
      { ...cost, wedding_id: past.wedding, unit_price_cents: 50_000, due_date: day(-1) },
    ])
    .throwOnError()

  await signIn(page, venue.staff)
  await expect(page).toHaveURL(venue.home)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.locator('dl')).toHaveText(/Upcoming weddings\D*1|1\D*Upcoming weddings/)
  await expect(page.locator('dl')).toContainText('0 of 1')
  await expect(page.locator('dl')).toContainText('R1 500.00')
  await expect(page.locator('dl')).toContainText('R500.00')

  const next = page.getByRole('list', { name: 'Next weddings' })
  await expect(next).toContainText('Ada & Ben')
  await expect(next).toContainText('In 3 days')
  await expect(next).toContainText('1 of 1 replied, 1 coming')
  await expect(next).not.toContainText('Cleo & Dan')
  const attention = page.getByRole('list', { name: 'Needs attention' })
  await expect(attention.getByRole('link')).toHaveText(['R500.00 late', 'Final numbers not in, 3 days left', 'No room chosen'])
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.setViewportSize({ width: 360, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  // It keeps itself up to date, and each line opens the page that fixes it.
  await admin.from('weddings').update({ status: 'finalised' }).eq('id', soon.wedding).throwOnError()
  await expect(attention.getByRole('link')).toHaveText(['R500.00 late'], { timeout: 15_000 })
  await expect(page.locator('dl')).toContainText('1 of 1')
  await attention.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Costs', level: 1 })).toBeVisible()
})
