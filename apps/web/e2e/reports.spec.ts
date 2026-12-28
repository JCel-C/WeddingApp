import { createServer, type Server } from 'node:http'
import { gunzipSync } from 'node:zlib'
import { chromium, expect, test } from '@playwright/test'
import { admin, guestLink, makePartner, makeVenue, makeWedding, seededPassword, type TestVenue } from './helpers'

// Stands in for the error service, and keeps exactly what was sent to it.
let recorder: Server
const received: string[] = []
test.beforeAll(async () => {
  recorder = createServer((request, response) => {
    const parts: Buffer[] = []
    request.on('data', (part: Buffer) => parts.push(part))
    request.on('end', () => {
      const body = Buffer.concat(parts)
      if (body.length > 0) {
        const text = request.headers['content-encoding'] === 'gzip' ? gunzipSync(body) : body
        received.push(`${request.url}\n${text.toString()}`)
      }
      response.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }).end('{}')
    })
  })
  await new Promise<void>((resolve) => recorder.listen(3103, resolve))
})
test.afterAll(() => new Promise((resolve) => recorder.close(resolve)))

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

test('error reports from the server, the website and the app name nobody', async ({ page, request }) => {
  test.slow()
  const made = await makeWedding(venue.id)
  const partner = await makePartner(venue.id, made.wedding)
  await admin
    .from('guests')
    .update({ name: 'Nomvula Private', allergy_text: 'Severe sesame reaction' })
    .eq('id', made.guest)
    .throwOnError()
  const link = await guestLink(request, made.wedding, partner)
  const token = link.path.split('/').pop()!
  const leak = `Nomvula Private: Severe sesame reaction ${token}`
  const arrived = (text: string) => expect.poll(() => received.filter((report) => report.includes(text)).length, { timeout: 15_000 })

  // In a guest's browser: one error, and one promise that nobody handled.
  await page.goto(link.path)
  await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.evaluate((message) => {
    setTimeout(() => {
      throw new RangeError(message)
    })
    void Promise.reject(new SyntaxError(message))
  }, leak)
  await arrived('RangeError').toBeGreaterThan(0)
  await arrived('SyntaxError').toBeGreaterThan(0)

  // In the couple's app. A browser has only the promise half of a phone's error
  // handler, and both halves send through the same beforeSend.
  const browser = await chromium.launch({ args: ['--disable-web-security'] })
  try {
    const app = await browser.newPage()
    await app.goto('http://localhost:3102')
    await app.getByLabel('Email').fill(partner)
    await app.getByLabel('Password').fill(seededPassword)
    await app.getByRole('button', { name: 'Sign in' }).click()
    await expect(app.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()
    await app.evaluate((message) => {
      void Promise.reject(new EvalError(message))
    }, leak)
    await arrived('sentry.javascript.react-native').toBeGreaterThan(0)
  } finally {
    await browser.close()
  }

  // On the server: a page and an API route that both fail.
  await admin.from('venue_branding').delete().eq('venue_id', venue.id).throwOnError()
  expect((await request.get(link.path)).status()).toBe(500)
  await arrived('/i/[token]').toBeGreaterThan(0)
  const before = received.length
  const reply = await request.post('/api/replies', {
    data: { token, version: 1, guests: [{ id: made.guest, rsvp: 'declined', meals: {}, dietaryTags: [], allergyText: '' }] },
    headers: { origin: 'http://localhost:3101' },
  })
  expect(reply.status()).toBe(500)
  await expect.poll(() => received.length, { timeout: 15_000 }).toBeGreaterThan(before)

  const everything = received.join('\n')
  const personal = [
    'Nomvula', 'sesame', token, partner, seededPassword, 'Zola', 'Test Venue', venue.slug, venue.id,
    made.wedding, made.guest, link.householdId, 'Mozilla', 'cookie', 'ip_address',
  ]
  for (const text of personal) expect(everything, text).not.toContain(text)
  expect(everything).toContain('"infer_ip":"never"')
  expect(everything).toContain('"environment":"test"')
})
