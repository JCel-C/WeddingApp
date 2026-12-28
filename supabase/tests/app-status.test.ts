import { createClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, test } from 'vitest'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) throw new Error('Run these tests with "pnpm test" from the repository root.')

const seeded = [{ id: 1, message: 'Hello from the local database' }]
const anonymous = createClient(url, key, { auth: { persistSession: false } })
const signedIn = createClient(url, key, { auth: { persistSession: false } })

beforeAll(async () => {
  const { error } = await signedIn.auth.signUp({
    email: `test-${crypto.randomUUID()}@example.com`,
    password: crypto.randomUUID(),
  })
  if (error) throw error
  const { data } = await signedIn.auth.getSession()
  if (!data.session) throw new Error('Expected a signed-in session')
})

describe.each([
  ['anonymous', anonymous],
  ['signed-in', signedIn],
])('app_status as an %s client', (_name, client) => {
  test('can be read', async () => {
    const { data, error } = await client.from('app_status').select()
    expect(error).toBeNull()
    expect(data).toEqual(seeded)
  })

  // 42501 is PostgreSQL's "insufficient privilege".
  test('cannot be written', async () => {
    const insert = await client.from('app_status').insert({ id: 1, message: 'x' })
    const update = await client.from('app_status').update({ message: 'x' }).eq('id', 1)
    const remove = await client.from('app_status').delete().eq('id', 1)
    expect([insert.error?.code, update.error?.code, remove.error?.code]).toEqual(['42501', '42501', '42501'])

    const { data } = await client.from('app_status').select()
    expect(data).toEqual(seeded)
  })
})
