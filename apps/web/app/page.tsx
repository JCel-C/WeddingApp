import { createClient } from '@supabase/supabase-js'
import { appStatusSchema, productName } from '@repo/core'

// Read the database on every request, not once at build time.
export const dynamic = 'force-dynamic'

async function readStatus(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    console.error('Supabase settings are missing. Start the app with "pnpm dev" from the repository root.')
    return null
  }

  const { data, error } = await createClient(url, key).from('app_status').select('message').single()
  if (error) {
    console.error('Could not read app_status:', error.message)
    return null
  }
  return appStatusSchema.parse(data).message
}

export default async function HomePage() {
  const message = await readStatus()

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold">{productName}</h1>
      {message ? (
        <div className="rounded-lg bg-surface p-4">
          <p className="text-sm text-muted">Read from the database</p>
          <p data-testid="status">{message}</p>
        </div>
      ) : (
        <p role="alert" className="text-error">
          The database could not be read. Check that it is running, then reload.
        </p>
      )}
    </main>
  )
}
