import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, tokenFor, type TestVenue } from './helpers'

// The smallest phone still in common use. Each test has its own venue, so they
// can run side by side.
test.use({ viewport: { width: 320, height: 568 }, hasTouch: true })
test.describe.configure({ mode: 'parallel' })

// The invitation fades in. A person who asks for less movement sees it at once, and so do these tests.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

let venue: TestVenue
let made: Awaited<ReturnType<typeof makeWedding>>
let partner: string
let link: { householdId: string; path: string }
test.beforeEach(async ({ request }) => {
  venue = await makeVenue()
  made = await makeWedding(venue.id)
  partner = await makePartner(venue.id, made.wedding)
  // A household of four, where nobody has replied.
  link = await guestLink(request, made.wedding, partner)
  await admin.from('guests').update({ name: 'Ada', rsvp: 'pending' }).eq('id', made.guest).throwOnError()
  await admin
    .from('guests')
    .insert(
      ['Ben', 'Cleo', 'Dan'].map((name, index) => ({
        venue_id: venue.id,
        wedding_id: made.wedding,
        household_id: link.householdId,
        name,
        position: index + 1,
      })),
    )
    .throwOnError()
})
test.afterEach(() => venue.remove())

const answers = async () => {
  const { data } = await admin
    .from('households')
    .select('version, link_version, last_replied_at, guests (name, rsvp, dietary_tags, allergy_text, guest_meal_choices (item_id))')
    .eq('id', link.householdId)
    .order('position', { referencedTable: 'guests' })
    .single()
    .throwOnError()
  return data
}

const setWedding = (values: { wedding_date?: string; rsvp_deadline?: string; status?: string }) =>
  admin.from('weddings').update(values).eq('id', made.wedding).throwOnError()
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()

/** The part of the page about one person's reply, dish or needs. */
const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
const send = (page: Page) => page.getByRole('button', { name: 'Send reply' })

async function reply(page: Page, name: string, dish?: string) {
  await group(page, `Will ${name} be there?`).getByLabel(dish ? 'Yes' : 'No').check()
  if (dish) await group(page, `Main for ${name}`).getByLabel(dish).check()
}

test('a household of four replies on a small phone, returns, and changes the reply', async ({ page }) => {
  await setWedding({ rsvp_deadline: '2030-04-04T21:59:59Z' })
  await admin.from('venue_branding').update({ primary_colour: '#0a5c36', welcome_text: 'See you soon' }).eq('venue_id', venue.id)
  await page.goto(link.path)
  await expect(page.getByRole('heading', { level: 1, name: 'Zola & Kim' })).toBeVisible()
  await expect(page.getByText('4 May 2030')).toBeVisible()
  await expect(page.getByText('See you soon')).toBeVisible()
  await expect(page.getByText('Please reply by 4 April 2030.')).toBeVisible()
  await expect(send(page)).toHaveCSS('background-color', 'rgb(10, 92, 54)')

  await reply(page, 'Ada', 'Beef')
  await group(page, 'Will Ben be there?').getByLabel('Yes').check()
  await reply(page, 'Cleo')
  await send(page).click()
  await expect(page.getByRole('alert').filter({ hasText: 'isn’t saved yet' })).toContainText('Ben: choose a dish for Main.')

  await group(page, 'Main for Ben').getByLabel('Risotto').check()
  await group(page, 'Dietary needs (optional) for Ben').getByLabel('Vegetarian').check()
  const allergy = ' Peanuts,\neven TRACES <b>!!'
  await page.getByLabel('Allergies for Ben').fill(allergy)

  // No sideways scrolling, nothing tiny to tap, and no field that makes an iPhone zoom in.
  const fit = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    smallTargets: [...document.querySelectorAll('label:has(input), button')].filter((node) => node.getBoundingClientRect().height < 44).length,
    spilling: [...document.querySelectorAll('label:has(input), button')].filter((node) => node.scrollWidth > node.clientWidth).map((node) => node.textContent),
    smallText: [...document.querySelectorAll('textarea, input, select')].filter((node) => parseFloat(getComputedStyle(node).fontSize) < 16).length,
    viewport: document.querySelector('meta[name=viewport]')?.getAttribute('content'),
  }))
  expect(fit).toEqual({ width: 320, smallTargets: 0, spilling: [], smallText: 0, viewport: 'width=device-width, initial-scale=1' })

  await send(page).click()
  await expect(page.getByRole('heading', { name: 'Thank you. Your reply is saved.' })).toBeFocused()
  const list = page.getByRole('list', { name: 'Replies' })
  await expect(list).toContainText('Peanuts,\neven TRACES <b>!!')
  const saved = await answers()
  expect(saved.last_replied_at).not.toBeNull()
  // Dan's reply can wait. The allergy text is stored exactly as it was typed.
  expect(saved.guests).toEqual([
    { name: 'Ada', rsvp: 'attending', dietary_tags: [], allergy_text: '', guest_meal_choices: [{ item_id: made.beef }] },
    { name: 'Ben', rsvp: 'attending', dietary_tags: ['vegetarian'], allergy_text: allergy, guest_meal_choices: [{ item_id: made.risotto }] },
    { name: 'Cleo', rsvp: 'declined', dietary_tags: [], allergy_text: '', guest_meal_choices: [] },
    { name: 'Dan', rsvp: 'pending', dietary_tags: [], allergy_text: '', guest_meal_choices: [] },
  ])

  // Later, through the same link.
  await page.goto('about:blank')
  await page.goto(link.path)
  await expect(page.getByRole('heading', { name: 'Your reply', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Change reply' }).click()
  await expect(page.getByLabel('Allergies for Ben')).toHaveValue(allergy)
  await reply(page, 'Ada', 'Risotto')
  await reply(page, 'Ben')
  await send(page).click()
  await expect(page.getByText('Thank you.')).toBeVisible()
  // Twice in one visit works too.
  await page.getByRole('button', { name: 'Change reply' }).click()
  await reply(page, 'Dan')
  await send(page).click()
  await expect(page.getByText('Thank you.')).toBeVisible()
  const changed = (await answers()).guests
  expect(changed[0]!.guest_meal_choices).toEqual([{ item_id: made.risotto }])
  // Someone who isn't coming keeps no dish or dietary details.
  expect(changed[1]).toEqual({ name: 'Ben', rsvp: 'declined', dietary_tags: [], allergy_text: '', guest_meal_choices: [] })
  expect(changed[3]!.rsvp).toBe('declined')
})

test('after the last day, and once finalised, a reply is read-only', async ({ page, request }) => {
  const body = {
    token: link.path.slice(3),
    version: 1,
    guests: [{ id: made.guest, rsvp: 'declined', meals: {}, dietaryTags: [], allergyText: '' }],
  }
  const before = await answers()
  for (const [values, text] of [
    [{ rsvp_deadline: daysFromNow(-1) }, 'The last day to reply has passed.'],
    [{ rsvp_deadline: daysFromNow(9), status: 'finalised' }, 'Replies are closed'],
  ] as const) {
    await setWedding(values)
    await page.goto(link.path)
    await expect(page.getByText(text)).toContainText('contact Zola & Kim')
    await expect(page.getByRole('list', { name: 'Replies' })).toContainText('Ada')
    await expect(page.getByRole('button')).toHaveCount(0)
    expect((await request.post('/api/replies', { data: body })).status()).toBe(409)
  }
  expect(await answers()).toEqual(before)
})

test('altered, cancelled and expired links are refused, and reveal nothing', async ({ page, request }) => {
  const token = link.path.slice(3)
  const bytes = Buffer.from(token, 'base64url')
  const withByte = (index: number) => {
    const copy = Buffer.from(bytes)
    copy[index]! ^= 1
    return copy.toString('base64url')
  }
  const refused = async (what: string, bad: string) => {
    const response = await request.get(`/i/${bad}`)
    expect(response.status(), what).toBe(404)
    const html = await response.text()
    for (const secret of ['Zola', 'Ada', 'Test Venue', '2030', venue.id, link.householdId]) {
      expect(html, `${what} reveals ${secret}`).not.toContain(secret)
    }
    const guests = [{ id: made.guest, rsvp: 'declined', meals: {}, dietaryTags: [], allergyText: '' }]
    const saved = await request.post('/api/replies', { data: { token: bad, version: 1, guests } })
    expect(saved.status(), what).toBe(404)
    return page.goto(`/i/${bad}`).then(() => page.locator('main').innerText())
  }

  const before = await answers()
  const messages = [
    await refused('another household', withByte(0)),
    await refused('another version', withByte(19)),
    await refused('another signature', withByte(51)),
    await refused('cut short', token.slice(0, -1)),
    await refused('nonsense', 'hello'),
  ]
  // The last character holds spare bits, so nearby letters mean the same bytes.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const twin = token.slice(0, -1) + alphabet[alphabet.indexOf(token.at(-1)!) + 1]
  expect(Buffer.from(twin, 'base64url').equals(bytes)).toBe(true)
  messages.push(await refused('same bytes, other text', twin))

  // 30 days after the wedding it still opens, and on the day after that it doesn't.
  await setWedding({ wedding_date: daysFromNow(-29).slice(0, 10) })
  expect((await request.get(link.path)).status()).toBe(200)
  await setWedding({ wedding_date: daysFromNow(-32).slice(0, 10) })
  messages.push(await refused('expired', token))
  await setWedding({ wedding_date: '2030-05-04' })
  expect(await answers()).toEqual(before)

  const cancel = await request.delete(`/api/weddings/${made.wedding}/households/${link.householdId}/link`, {
    headers: { Authorization: `Bearer ${await tokenFor(partner)}` },
  })
  expect(cancel.status()).toBe(200)
  messages.push(await refused('cancelled', token))
  // Every refusal reads the same, and the replacement link works.
  expect(new Set(messages).size).toBe(1)
  const next = await guestLink(request, made.wedding, partner)
  expect(next.path).not.toBe(link.path)
  expect((await request.get(next.path)).status()).toBe(200)
})

test('a preview bot changes nothing, and sees no guest names', async ({ request }) => {
  const everything = async () => {
    const { data } = await admin
      .from('weddings')
      .select('*, households (*, guests (*, guest_meal_choices (*))), wedding_menu_items (*), audit_events (*), invitations (*)')
      .eq('id', made.wedding)
      .single()
      .throwOnError()
    return data
  }
  const before = await everything()
  for (const agent of ['WhatsApp/2.24', 'facebookexternalhit/1.1', 'TelegramBot (like TwitterBot)', 'Slackbot-LinkExpanding 1.0']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await request.fetch(link.path, { method, headers: { 'User-Agent': agent } })
      expect(response.status()).toBe(200)
      expect(response.headers()['x-robots-tag']).toContain('noindex')
      expect(response.headers()['referrer-policy']).toBe('no-referrer')
      expect(response.headers()['cache-control']).toContain('no-store')
      if (method === 'HEAD') continue
      const html = await response.text()
      // Bots that build previews get their tags in the head.
      const head = html.slice(0, html.indexOf('</head>'))
      expect(head).toContain('<meta property="og:title" content="Zola &amp; Kim"/>')
      expect(head).toContain('<meta property="og:description" content="4 May 2030 at Test Venue"/>')
      expect(head).toContain('name="robots" content="noindex')
      for (const name of ['Ada', 'Ben', 'Cleo', 'Test family']) expect(head).not.toContain(name)
    }
  }
  expect(await everything()).toEqual(before)
})

test('the page works with only a keyboard, and passes an accessibility scan', async ({ page }) => {
  const scan = async (state: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`), state).toEqual([])
  }
  // A pale brand colour is the hardest case for contrast.
  await admin.from('venue_branding').update({ primary_colour: '#ffe066' }).eq('venue_id', venue.id).throwOnError()
  await page.goto(link.path)
  await scan('empty form')

  const { keyboard } = page
  /** Presses Tab until the focus reaches something, as a person would. */
  const tabTo = async (what: ReturnType<Page['locator']>) => {
    for (let presses = 0; presses < 60; presses++) {
      if (await what.evaluate((node) => node === document.activeElement)) return
      await keyboard.press('Tab')
    }
    await expect(what).toBeFocused()
  }
  // Sending too early moves to the message, which links to the person.
  await tabTo(send(page))
  await keyboard.press('Enter')
  await expect(page.getByText('Your reply isn’t saved yet')).toBeVisible()
  await expect(page.locator('div[role=alert]:focus')).toHaveCount(1)
  await scan('form with a problem')
  await keyboard.press('Tab')
  await keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Ada', exact: true })).toBeFocused()

  await tabTo(group(page, 'Will Ada be there?').getByLabel('Yes'))
  // The focused option is outlined.
  const outline = await group(page, 'Will Ada be there?').locator('label').first().evaluate((node) => getComputedStyle(node).outlineStyle)
  expect(outline).toBe('solid')
  await keyboard.press('Space')
  await tabTo(group(page, 'Main for Ada').getByLabel('Beef'))
  await keyboard.press('ArrowDown')
  await tabTo(group(page, 'Dietary needs (optional) for Ada').getByLabel('Halal'))
  await keyboard.press('Space')
  await tabTo(page.getByLabel('Allergies for Ada'))
  await keyboard.type('Sesame')
  await scan('filled form')
  await tabTo(send(page))
  await keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Thank you. Your reply is saved.' })).toBeFocused()
  await scan('confirmation')
  expect((await answers()).guests[0]).toEqual({
    name: 'Ada', rsvp: 'attending', dietary_tags: ['halal'], allergy_text: 'Sesame', guest_meal_choices: [{ item_id: made.risotto }],
  })
  await page.goto('/i/nonsense')
  await scan('refused link')
})

test('a reply can’t reach another household, an unoffered dish or an older version', async ({ request }) => {
  const other = await makeWedding(venue.id)
  const token = link.path.slice(3)
  const guest = { id: made.guest, rsvp: 'attending', meals: { [made.course]: made.beef }, dietaryTags: [], allergyText: '' }
  const post = (data: object) => request.post('/api/replies', { data: { token, version: 1, guests: [guest], ...data } })
  const theirs = () => admin.from('guests').select().eq('id', other.guest).single().throwOnError()
  const [before, theirsBefore] = [await answers(), (await theirs()).data]

  expect((await post({ guests: [guest, { ...guest, id: other.guest }] })).status()).toBe(409)
  expect((await post({ guests: [guest, { ...guest, id: randomUUID() }] })).status()).toBe(409)
  expect((await post({ guests: [{ ...guest, meals: { [made.course]: other.beef } }] })).status()).toBe(400)
  expect((await post({ guests: [{ ...guest, meals: { ...guest.meals, [other.course]: other.beef } }] })).status()).toBe(409)
  expect((await post({ guests: [{ ...guest, allergyText: 'x'.repeat(501) }] })).status()).toBe(400)
  expect((await post({ version: 0 })).status()).toBe(409)
  expect(await answers()).toEqual(before)
  expect((await theirs()).data).toEqual(theirsBefore)
  expect((await post({})).status()).toBe(200)
  // The same reply again is based on an older version now.
  expect((await post({})).status()).toBe(409)
})

test('someone whose dish was withdrawn is asked to choose again', async ({ page }) => {
  await page.goto(link.path)
  await reply(page, 'Ada', 'Beef')
  await send(page).click()
  await expect(page.getByText('Thank you.')).toBeVisible()
  await admin.from('wedding_menu_items').delete().eq('wedding_id', made.wedding).eq('item_id', made.beef).throwOnError()
  await page.goto(link.path)
  await expect(group(page, 'Main for Ada').getByRole('radio')).toHaveCount(1)
  await send(page).click()
  await expect(page.getByRole('link', { name: 'Ada: choose a dish for Main.' })).toBeVisible()
  await reply(page, 'Ada', 'Risotto')

  // A lost connection keeps the answers.
  await page.route('**/api/replies', (route) => route.abort('internetdisconnected'))
  await send(page).click()
  await expect(page.getByText('There’s no connection.')).toBeVisible()
  await page.unroute('**/api/replies')
  await send(page).click()
  await expect(page.getByText('Thank you.')).toBeVisible()
})

test('too many requests are slowed down', async ({ request }) => {
  const burst = async (count: number, work: (request: APIRequestContext) => Promise<{ status(): number }>) => {
    const statuses = await Promise.all(Array.from({ length: count }, () => work(request).then((response) => response.status())))
    return { allowed: statuses.filter((status) => status !== 429).length, slowed: statuses.filter((status) => status === 429).length }
  }
  const from = (address: string) => ({ headers: { 'X-Forwarded-For': address } })
  const address = `test-${randomUUID()}`
  expect(await burst(125, (each) => each.get('/i/nonsense', from(address)))).toEqual({ allowed: 120, slowed: 5 })
  // Other visitors aren't affected.
  expect((await request.get(link.path, from(`test-${randomUUID()}`))).status()).toBe(200)
  // One household can't be flooded by changing address.
  const data = { token: link.path.slice(3), version: 0, guests: [{ id: made.guest, rsvp: 'declined', meals: {}, dietaryTags: [], allergyText: '' }] }
  expect(await burst(23, (each) => each.post('/api/replies', { data, ...from(`test-${randomUUID()}`) }))).toEqual({ allowed: 20, slowed: 3 })
})
