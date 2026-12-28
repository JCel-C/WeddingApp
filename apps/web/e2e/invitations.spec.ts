import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import { admin, emailedLink, inviteCouple, newAddress, postAs, signIn, tokenFor, venue } from './helpers'

const password = 'a-new-local-password'
const refused = 'This invitation can’t be used'

async function pending(address: string) {
  const { data } = await admin.from('invitations').select().eq('email', address).is('revoked_at', null).throwOnError()
  return data
}

test('a new staff member accepts by email, once', async ({ page, browser, request }) => {
  const address = newAddress('staff')
  const { id } = await venue('rosewood')
  const token = await tokenFor('admin@rosewood.example')
  const response = await postAs(request, token, { kind: 'venue', venueId: id, role: 'staff', email: address })
  expect(response.status()).toBe(201)
  const link = await emailedLink(request, address)

  await page.goto(link)
  await page.getByLabel('Choose a password').fill(password)
  await page.getByRole('button', { name: 'Accept invitation' }).click()
  await expect(page).toHaveURL('/venue/rosewood')
  await expect(page.getByText(`${address}, staff`)).toBeVisible()

  const stranger = await browser.newPage()
  await stranger.goto(link)
  await expect(stranger.getByRole('heading', { name: refused })).toBeVisible()
  const again = await request.post('/api/invitations/accept', {
    data: { token: link.split('/').pop(), password },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(again.status()).toBe(410)

  // They can sign in later with the password they chose.
  await signIn(stranger, address, password)
  await expect(stranger).toHaveURL('/venue/rosewood')
  await stranger.close()
})

test('a couple accepts and reaches only their own wedding', async ({ page, request }) => {
  const address = newAddress('couple')
  const { first } = await venue('rosewood')
  await page.goto(await inviteCouple(request, address, first.id))
  await page.getByLabel('Choose a password').fill(password)
  await page.getByRole('button', { name: 'Accept invitation' }).click()
  await expect(page.getByText('mobile app')).toBeVisible()

  const members = await admin.from('wedding_members').select('user_id').eq('wedding_id', first.id)
  expect(members.error).toBeNull()
  const response = await request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/weddings?select=id`, {
    headers: {
      apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      Authorization: `Bearer ${await tokenFor(address, password)}`,
    },
  })
  expect(await response.json()).toEqual([{ id: first.id }])
})

test('an expired invitation is refused', async ({ page, request, baseURL }) => {
  const address = newAddress('late')
  const { first } = await venue('rosewood')
  const link = await inviteCouple(request, address, first.id)
  await admin
    .from('invitations')
    .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
    .eq('email', address)
    .throwOnError()

  await page.goto(link)
  await expect(page.getByRole('heading', { name: refused })).toBeVisible()
  const response = await request.post('/api/invitations/accept', {
    data: { token: link.split('/').pop(), password },
    headers: { origin: baseURL! },
  })
  expect(response.status()).toBe(410)
  await expect(tokenFor(address, password)).rejects.toThrow()
})

test('inviting someone again cancels the earlier link', async ({ page, request }) => {
  const address = newAddress('again')
  const { first } = await venue('rosewood')
  const earlier = await inviteCouple(request, address, first.id)
  let later = earlier
  await expect(async () => {
    if (later === earlier) later = await inviteCouple(request, address, first.id)
    expect(later).not.toBe(earlier)
  }).toPass()

  await page.goto(earlier)
  await expect(page.getByRole('heading', { name: refused })).toBeVisible()
  await page.goto(later)
  await expect(page.getByRole('heading', { name: 'Rosewood Estate' })).toBeVisible()
  expect(await pending(address)).toHaveLength(1)
})

test('two attempts at the same moment: only one works', async ({ request, baseURL }) => {
  const address = newAddress('race')
  const { first } = await venue('rosewood')
  const token = (await inviteCouple(request, address, first.id)).split('/').pop()
  const attempt = () =>
    request.post('/api/invitations/accept', { data: { token, password }, headers: { origin: baseURL! } })
  const statuses = (await Promise.all([attempt(), attempt(), attempt()])).map((response) => response.status())
  expect(statuses.filter((status) => status === 200)).toHaveLength(1)
  await tokenFor(address, password)
})

test('opening or previewing a link changes nothing', async ({ request }) => {
  const address = newAddress('preview')
  const { first } = await venue('rosewood')
  const link = await inviteCouple(request, address, first.id)
  const before = await pending(address)
  await request.get(link, { headers: { 'User-Agent': 'WhatsApp/2.0' } })
  await request.head(link)
  expect(await pending(address)).toEqual(before)
})

test('someone with an account signs in to accept, and nobody else can', async ({ page, request }) => {
  const address = 'couple2b@lakeside.example'
  const { second } = await venue('rosewood')
  const link = await inviteCouple(request, address, second.id)

  // Signed in as someone else.
  await signIn(page, 'admin@lakeside.example')
  await expect(page).toHaveURL('/venue/lakeside')
  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'This invitation is for someone else' })).toBeVisible()
  const wrong = await page.request.post('/api/invitations/accept', {
    data: { token: link.split('/').pop() },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(wrong.status()).toBe(403)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')

  // A new password must not take over the existing account.
  await page.goto(link)
  await page.getByLabel('Choose a password').fill(password)
  await page.getByRole('button', { name: 'Accept invitation' }).click()
  await expect(page.getByText('You already have an account.')).toBeVisible()

  await page.getByRole('link', { name: 'I already have an account' }).click()
  await page.getByLabel('Email').fill(address)
  await page.getByLabel('Password').fill('local-password-only')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(link)
  await page.getByRole('button', { name: 'Accept invitation' }).click()
  await expect(page.getByText('mobile app')).toBeVisible()

  // Put the seeded couple back as they were.
  const { data } = await admin.from('invitations').select('accepted_by').eq('email', address).not('accepted_by', 'is', null)
  expect(data!.length).toBeGreaterThan(0)
  await admin.from('wedding_members').delete().eq('wedding_id', second.id).eq('user_id', data![0]!.accepted_by!).throwOnError()
})

test('the script creates a venue and invites its admin', async ({ page, request }) => {
  const slug = `test-${randomUUID()}`
  const address = newAddress('owner')
  await promisify(execFile)(process.execPath, [
    join(import.meta.dirname, '../../../scripts/create-venue.mjs'),
    "Test & O'Brien Venue",
    slug,
    address,
  ])
  try {
    await page.goto(await emailedLink(request, address))
    await page.getByLabel('Choose a password').fill(password)
    await page.getByRole('button', { name: 'Accept invitation' }).click()
    await expect(page.getByText("Test & O'Brien Venue")).toBeVisible()
    await expect(page.getByText(`${address}, venue admin`)).toBeVisible()
  } finally {
    await admin.from('venues').delete().eq('slug', slug).throwOnError()
  }
})
