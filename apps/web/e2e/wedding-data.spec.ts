import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, signIn, type TestVenue } from './helpers'

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
test.beforeEach(async () => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
})
test.afterEach(() => venue.remove())

const allergy = 'Sesame, "even traces"\nand kiwi'
const accountOf = async (email: string) => {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 })
  return data.users.find((user) => user.email === email)
}

test('an admin downloads a wedding’s data, then deletes it for good', async ({ page, request }) => {
  await admin.from('guests').update({ allergy_text: allergy }).eq('id', made.guest).throwOnError()
  const link = await guestLink(request, made.wedding, partner)
  const partnerId = (await accountOf(partner))!.id
  await signIn(page, venue.admin)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.goto(`${venue.home}/weddings/${made.wedding}`)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download the data' }).click(),
  ])
  const data = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(data).toMatchObject({
    venue: 'Test Venue',
    couple: [{ email: partner }],
    households: [{ name: 'Test family' }],
    now: { coupleNames: 'Zola & Kim', guests: [{ name: 'Test guest', allergyText: allergy, meals: { [made.course]: made.beef } }] },
  })
  const events = () => admin.from('audit_events').select('action, wedding_id, entity_id').eq('venue_id', venue.id).throwOnError()
  expect((await events()).data).toContainEqual({ action: 'exported', wedding_id: made.wedding, entity_id: made.wedding })

  // The wrong names delete nothing.
  await page.getByRole('button', { name: 'Delete this wedding' }).click()
  await page.getByLabel(/^Type “Zola & Kim”/).fill('Zola')
  await page.getByRole('button', { name: 'Delete for good' }).click()
  await expect(page.getByText('Those aren’t the couple’s names.')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.getByLabel(/^Type “Zola & Kim”/).fill('Zola & Kim')
  await page.getByRole('button', { name: 'Delete for good' }).click()
  await expect(page).toHaveURL(venue.home)
  await expect(page.getByText('Zola & Kim')).toHaveCount(0)

  expect((await admin.from('weddings').select('id').eq('id', made.wedding)).data).toEqual([])
  expect((await admin.auth.admin.getUserById(partnerId)).data.user).toBeNull()
  expect((await request.get(link.path)).status()).toBe(404)
  // What stays says that a wedding was deleted, but not whose.
  expect((await events()).data).toEqual([{ action: 'deleted', wedding_id: null, entity_id: made.wedding }])
})

test('a sign-in that is used elsewhere survives, and staff see neither choice', async ({ page, request }) => {
  const other = await makeWedding(venue.id)
  const user = (await accountOf(partner))!
  await admin.from('wedding_members').insert({ venue_id: venue.id, wedding_id: other.wedding, user_id: user.id }).throwOnError()

  await signIn(page, venue.staff)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.goto(`${venue.home}/weddings/${made.wedding}`)
  await expect(page.getByRole('heading', { name: 'Live numbers' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Wedding data' })).toHaveCount(0)

  const { data } = await admin
    .rpc('delete_wedding', { p_venue_id: venue.id, p_actor_id: user.id, p_wedding_id: made.wedding, p_couple_names: ' Zola & Kim ' })
  expect(data).toBeNull()
  expect(await accountOf(partner)).toBeDefined()
  expect((await request.get(`/i/${'A'.repeat(70)}`)).status()).toBe(404)
})

test('everyone can read the privacy notice and send feedback', async ({ page, request }) => {
  const link = await guestLink(request, made.wedding, partner)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(link.path)
  const feedback = page.getByRole('link', { name: 'Send feedback' })
  await expect(feedback).toHaveAttribute('href', /^mailto:feedback@/)
  expect(await feedback.getAttribute('href')).not.toContain(link.path.split('/').pop()!)
  await page.getByRole('link', { name: 'Open invitation' }).click()
  await page.getByRole('link', { name: 'Privacy' }).click()
  await expect(page.getByRole('heading', { name: 'Privacy notice', level: 1 })).toBeVisible()
  await expect(page.getByText('This is a draft for testing.')).toBeVisible()
  // In the venue's look, like the rest of the guest's pages.
  await expect(page.getByText('Test Venue', { exact: true })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('link', { name: 'Back to the invitation' }).click()
  // Its doors stay open for someone who was already inside.
  await expect(page.getByRole('link', { name: 'Open invitation' })).toBeHidden()
  await expect(page.locator('#invitation')).toHaveJSProperty('inert', false)
  await expect(page.getByRole('button', { name: 'Send reply' })).toBeVisible()

  // The notice says that guests get no cookies.
  expect(await page.context().cookies()).toEqual([])

  await page.goto('/sign-in')
  await page.getByRole('link', { name: 'Privacy' }).click()
  await expect(page.getByRole('heading', { name: 'How long we keep it' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  // In the couple's app, before and after signing in.
  await page.goto('http://localhost:3102')
  await page.getByRole('button', { name: 'Privacy' }).click()
  await expect(page.getByText('This is a draft for testing.')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send feedback' })).toBeVisible()
})
