import { randomUUID } from 'node:crypto'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@repo/database/types'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const mailpit = process.env.MAILPIT_URL!
export const seededPassword = 'local-password-only'

/** For arranging and checking data, never for what a test is proving. */
export const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })

export const newAddress = (name: string) => `${name}-${randomUUID()}@example.com`

export async function signIn(page: Page, email: string, password = seededPassword) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** An access token, which is how the mobile app calls the API. */
export async function tokenFor(email: string, password = seededPassword) {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session.access_token
}

export async function postAs(request: APIRequestContext, token: string, data: object) {
  return request.post('/api/invitations', { data, headers: { Authorization: `Bearer ${token}` } })
}

export async function venue(slug: string) {
  const { data } = await admin
    .from('venues')
    .select('id, name, weddings (id, couple_names, wedding_date)')
    .eq('slug', slug)
    .single()
    .throwOnError()
  const [first, second] = data.weddings.sort((a, b) => a.wedding_date.localeCompare(b.wedding_date))
  if (!first || !second) throw new Error('Seed data is missing. Run "pnpm db:reset".')
  return { ...data, first, second }
}

/** The path of the newest invitation link sent to an address. */
export async function emailedLink(request: APIRequestContext, address: string): Promise<string> {
  let path = ''
  await expect(async () => {
    const found = await request.get(`${mailpit}/api/v1/search`, { params: { query: `to:"${address}"` } })
    const { messages } = (await found.json()) as { messages: { ID: string }[] }
    const message = await request.get(`${mailpit}/api/v1/message/${messages[0]!.ID}`)
    const { Text } = (await message.json()) as { Text: string }
    path = Text.match(/\/invite\/[A-Za-z0-9_-]{43}/)![0]
  }).toPass({ timeout: 10_000 })
  return path
}

export async function inviteCouple(request: APIRequestContext, address: string, weddingId: string) {
  const token = await tokenFor('staff@rosewood.example')
  const response = await postAs(request, token, { kind: 'couple', weddingId, email: address })
  expect(response.status()).toBe(201)
  return emailedLink(request, address)
}
