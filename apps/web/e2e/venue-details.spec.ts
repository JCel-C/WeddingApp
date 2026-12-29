import AxeBuilder from '@axe-core/playwright'
import { createClient } from '@supabase/supabase-js'
import { expect, test, type Page } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, seededPassword, signIn, tokenFor, type TestVenue } from './helpers'

// The invitation fades in.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
})
test.afterEach(() => venue.remove())

const scan = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
const fits = async (page: Page, width: number) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
const empty = { about: '', address: '', phone: '', email: '', website: '', parking: '', accessibility: '', stay: '', rules: '' }

test('the admin writes, previews and publishes, and only then the couple and their guests see it', async ({ page, browser, request }) => {
  const { path } = await guestLink(request, made.wedding, partner)
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' })
  const phone = await context.newPage()
  await phone.goto(path)
  await expect(phone.getByRole('region', { name: 'The venue' })).toHaveCount(0)

  await signIn(page, venue.admin)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.goto(`${venue.home}/admin`)
  await page.getByRole('link', { name: 'Update venue details' }).click()
  const preview = page.getByRole('region', { name: 'Preview' })
  await expect(preview).toContainText('Nothing to show yet.')
  await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0)

  await page.getByLabel('About the venue').fill('Oaks & water.\n<b>Quiet</b>')
  await page.getByLabel('Address').fill('7 Oak Road, Paarl & Valley')
  await page.getByLabel('Website').fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter a web address, such as www.venue.example.')).toBeVisible()
  await page.getByLabel('Website').fill('www.venue.example')
  await page.getByLabel('Phone').fill('021 555 0100')
  await page.getByLabel('Email').fill('hello@venue.example')
  await page.getByLabel('Parking and directions').fill('Use the main gate.')
  await page.getByLabel('House rules').fill('Unbroken'.repeat(12))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(preview).toContainText('Oaks & water.')
  await expect(page.getByText('Your saved changes aren’t published yet.')).toBeVisible()
  await scan(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await fits(page, 360)
  await page.setViewportSize({ width: 1280, height: 720 })

  // A draft reaches nobody, not even someone who asks the database.
  await phone.goto(path)
  expect(await phone.content()).not.toMatch(/Oaks|Oak Road|555 0100/)
  const couple = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${await tokenFor(partner)}` } },
  })
  expect((await couple.from('venue_drafts').select()).data).toEqual([])
  expect((await couple.from('venue_details').select()).data).toEqual([])

  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText(/Published on /)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0)

  await phone.goto(path)
  const day = phone.getByRole('region', { name: 'The day' })
  const about = phone.getByRole('region', { name: 'The venue' })
  await expect(day).toContainText('7 Oak Road, Paarl & Valley')
  await expect(about).toContainText('<b>Quiet</b>')
  // Said once, because the couple wrote no other address.
  await expect(about).not.toContainText('Oak Road')
  await expect(about.getByRole('link', { name: 'Phone: 021 555 0100' })).toHaveAttribute('href', 'tel:0215550100')
  await expect(about.getByRole('link', { name: 'Email: hello@venue.example' })).toHaveAttribute('href', 'mailto:hello@venue.example')
  await expect(about.getByRole('link', { name: 'Website: www.venue.example' })).toHaveAttribute('href', 'https://www.venue.example')
  await expect(about.getByText('Use the main gate.')).toBeHidden()
  await about.getByText('Parking and directions').click()
  await expect(about.getByText('Use the main gate.')).toBeVisible()
  await about.getByText('House rules').click()
  await expect(about.getByText('Places to stay')).toHaveCount(0)
  await fits(phone, 320)
  await scan(phone)
  expect(await (await request.get(`${path}/calendar`)).text()).toContain('7 Oak Road')

  // The couple marries at a church, so that address leads, and the venue's stays findable.
  const card = { venue_id: venue.id, wedding_id: made.wedding, address: 'The Church, 2 Hill Street' }
  await admin.from('invitation_cards').insert(card).throwOnError()
  await phone.goto(path)
  await expect(day).toContainText('The Church, 2 Hill Street')
  await expect(day).not.toContainText('Oak Road')
  await expect(about).toContainText('7 Oak Road, Paarl & Valley')
  await scan(phone)

  // The couple's app shows the same.
  await phone.setViewportSize({ width: 360, height: 640 })
  await phone.goto('http://localhost:3102')
  await phone.getByLabel('Email').fill(partner)
  await phone.getByLabel('Password').fill(seededPassword)
  await phone.getByRole('button', { name: 'Sign in' }).click()
  await phone.getByRole('button', { name: /^Invitation\. / }).click()
  await expect(phone.getByText('Leave this empty to use your venue’s address: 7 Oak Road, Paarl & Valley')).toBeVisible()
  await phone.goBack()
  await phone.getByRole('button', { name: 'Your venue. Address and details.' }).click()
  await expect(phone.getByRole('button', { name: 'Phone: 021 555 0100' })).toBeVisible()
  await expect(phone.getByText('Use the main gate.')).toBeVisible()
  await fits(phone, 360)
  // By the WCAG rules only: the others are about web pages, and this is a phone app.
  const wcag = new AxeBuilder({ page: phone }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  expect((await wcag.analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])

  // A new draft leaves what is published alone, until it is published too.
  await page.getByRole('textbox', { name: 'Phone' }).fill('021 555 0199')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Your saved changes aren’t published yet.')).toBeVisible()
  await phone.goto(path)
  await expect(about).toContainText('021 555 0100')
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByText('Your saved changes aren’t published yet.')).toHaveCount(0)
  await phone.goto(path)
  await expect(about).toContainText('021 555 0199')
  await context.close()
})

test('publishing shows exactly the draft that was checked, and only an admin of this venue can', async ({ page, request }) => {
  const other = await makeVenue()
  try {
    const call = async (email: string, method: string, path: string, data: object) =>
      (await request.fetch(`/api/venues/${venue.id}/details${path}`, { method, data, headers: { Authorization: `Bearer ${await tokenFor(email)}` } })).status()
    const save = (version: number, about: string, email = venue.admin) => call(email, 'PUT', '', { version, data: { ...empty, about } })
    expect(await call(venue.admin, 'POST', '/publish', { version: 1 })).toBe(409)
    // Two admins at the same moment: one wins, and the other must look again.
    expect((await Promise.all([save(0, 'One'), save(0, 'Two')])).sort()).toEqual([200, 409])
    expect(await save(1, 'Newer')).toBe(200)
    expect(await call(venue.admin, 'POST', '/publish', { version: 1 })).toBe(409)
    expect([await save(2, 'X', venue.staff), await save(2, 'X', other.admin), await save(2, 'X', partner)]).toEqual([403, 404, 404])
    expect(await call(venue.staff, 'POST', '/publish', { version: 2 })).toBe(403)
    expect((await admin.from('venue_details').select().eq('venue_id', venue.id)).data).toEqual([])
    expect(await call(venue.admin, 'POST', '/publish', { version: 2 })).toBe(200)
    const { data } = await admin.from('venue_details').select('details').eq('venue_id', venue.id).single()
    expect(data!.details).toEqual({ ...empty, about: 'Newer' })

    await signIn(page, venue.staff)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await page.goto(`${venue.home}/details`)
    await expect(page).toHaveURL(venue.home)
  } finally {
    await other.remove()
  }
})
