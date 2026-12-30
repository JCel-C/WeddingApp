import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, type TestVenue } from './helpers'

// The doors only show to people who haven't asked for less movement.
test.use({ viewport: { width: 320, height: 568 }, contextOptions: { reducedMotion: 'no-preference' } })
test.describe.configure({ mode: 'parallel' })

let venue: TestVenue
let link: { householdId: string; path: string }
test.beforeEach(async ({ request }) => {
  venue = await makeVenue()
  const made = await makeWedding(venue.id)
  link = await guestLink(request, made.wedding, await makePartner(venue.id, made.wedding))
})
test.afterEach(() => venue.remove())

const handle = (page: Page) => page.getByRole('link', { name: 'Open invitation' })
const names = (page: Page) => page.getByRole('heading', { level: 1, name: 'Zola & Kim' })
async function scan(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
}

for (const colour of ['#ffe066', '#1f4e5f', '#808080'])
  test(`the doors open with the keyboard, and pass a scan closed and open, in ${colour}`, async ({ page }) => {
    await admin.from('venue_branding').update({ primary_colour: colour }).eq('venue_id', venue.id).throwOnError()
    await page.goto(link.path)
    // Nothing behind the doors can be reached until they open.
    await expect(page.locator('#invitation')).toHaveJSProperty('inert', true)
    await scan(page, 'closed')
    await page.keyboard.press('Tab')
    await expect(handle(page)).toBeFocused()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.querySelector('#invitation')!.contains(document.activeElement))).toBe(false)
    await handle(page).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#invitation')).toBeFocused()
    await expect(handle(page)).toHaveCount(0)
    await expect(names(page)).toBeVisible()
    // Everything has arrived before the scan, because text that is still fading in is pale.
    await page.waitForFunction(() => document.getAnimations().every((one) => !(one.timeline instanceof DocumentTimeline) || one.playState === 'finished'))
    await scan(page, 'open')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Reply', exact: true })).toBeFocused()
    // It scrolls again, and only up and down.
    expect(await page.evaluate(() => [document.documentElement.style.overflow, document.documentElement.scrollWidth])).toEqual(['', 320])
  })

test('guests who replied, or asked for less movement, go straight in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(link.path)
  await expect(names(page)).toBeVisible()
  await expect(handle(page)).toBeHidden()
  await expect(page.locator('#invitation')).toHaveJSProperty('inert', false)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await expect(handle(page)).toBeVisible()
  await admin.from('households').update({ last_replied_at: new Date().toISOString() }).eq('id', link.householdId).throwOnError()
  await page.reload()
  await expect(names(page)).toBeVisible()
  await expect(handle(page)).toHaveCount(0)
})

test('the doors open even if the page’s script never loads', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(link.path)
  await handle(page).click()
  await expect(handle(page)).toBeHidden()
  await expect(names(page)).toBeVisible()
  await context.close()
})
