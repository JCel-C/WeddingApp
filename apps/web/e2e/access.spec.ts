import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { postAs, signIn, tokenFor, venue } from './helpers'

test('people who are not signed in reach nothing', async ({ page, request }) => {
  for (const path of ['/', '/venue', '/venue/rosewood', '/venue/rosewood/brand']) {
    await page.goto(path)
    await expect(page).toHaveURL('/sign-in')
  }
  const origin = new URL(page.url()).origin
  const response = await request.post('/api/invitations', { data: {}, headers: { origin } })
  expect(response.status()).toBe(401)
})

test('a venue admin sees their own venue and not the other one', async ({ page }) => {
  await signIn(page, 'admin@rosewood.example')
  await expect(page).toHaveURL('/venue/rosewood')
  await expect(page.getByText('Rosewood Estate')).toBeVisible()
  await expect(page.getByText('venue admin')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Lakeside')
  await expect(page.locator('body')).not.toContainText('Lerato')
  await page.getByRole('link', { name: 'Weddings', exact: true }).click()
  await expect(page.getByText('Thandi & Marco')).toBeVisible()
  await expect(page.getByText('Priya & Daniel')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Lakeside')
  await expect(page.locator('body')).not.toContainText('Lerato')

  expect((await page.goto('/venue/lakeside'))?.status()).toBe(404)
  await page.goto('/venue')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')
  await page.goto('/venue')
  await expect(page).toHaveURL('/sign-in')
})

test('a couple cannot open the venue area', async ({ page }) => {
  await signIn(page, 'couple1a@rosewood.example')
  await expect(page.getByText('mobile app')).toBeVisible()
  await page.goto('/venue')
  await expect(page).toHaveURL('/')
  expect((await page.goto('/venue/rosewood'))?.status()).toBe(404)
})

test('a wrong password and an unknown address get the same answer', async ({ page }) => {
  for (const email of ['admin@rosewood.example', 'nobody@example.com']) {
    await signIn(page, email, 'not-the-password')
    await expect(page.getByText('That email and password don’t match.')).toBeVisible()
  }
})

test('only the right people can invite', async ({ request }) => {
  const rosewood = await venue('rosewood')
  const lakeside = await venue('lakeside')
  const email = 'refused@example.com'
  const staffInvite = { kind: 'venue', venueId: rosewood.id, role: 'staff', email }
  const coupleInvite = { kind: 'couple', weddingId: rosewood.first.id, email }

  const attempts = [
    ['staff@rosewood.example', staffInvite, 403],
    ['staff@rosewood.example', { ...coupleInvite, weddingId: lakeside.first.id }, 404],
    ['admin@rosewood.example', { ...staffInvite, venueId: lakeside.id }, 404],
    ['admin@lakeside.example', coupleInvite, 404],
    ['couple1a@rosewood.example', staffInvite, 404],
    ['couple1a@rosewood.example', coupleInvite, 404],
    ['couple1a@rosewood.example', { ...coupleInvite, weddingId: rosewood.second.id }, 404],
    ['admin@rosewood.example', { ...staffInvite, role: 'owner' }, 400],
  ] as const
  for (const [person, body, status] of attempts) {
    const response = await postAs(request, await tokenFor(person), body)
    expect(response.status(), `${person} ${JSON.stringify(body)}`).toBe(status)
  }
})

test('a request started by another site is refused, even with a valid session', async ({ page }) => {
  await signIn(page, 'admin@rosewood.example')
  await expect(page).toHaveURL('/venue/rosewood')
  const { id } = await venue('rosewood')
  const response = await page.request.post('/api/invitations', {
    data: { kind: 'venue', venueId: id, role: 'staff', email: 'refused@example.com' },
    headers: { origin: 'https://evil.example' },
  })
  expect(response.status()).toBe(403)
})

test('page scripts cannot read the session', async ({ page, context }) => {
  await signIn(page, 'admin@rosewood.example')
  await expect(page).toHaveURL('/venue/rosewood')
  const session = (await context.cookies()).filter((cookie) => cookie.name.startsWith('sb-'))
  expect(session.length).toBeGreaterThan(0)
  expect(session.every((cookie) => cookie.httpOnly)).toBe(true)
})

test('the secret key is not in anything sent to browsers', async () => {
  const folder = join(import.meta.dirname, '../.next/static')
  const files = (await readdir(folder, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const text = await readFile(join(file.parentPath, file.name), 'utf8')
    expect(text.includes(process.env.SUPABASE_SECRET_KEY!), file.name).toBe(false)
  }
})
