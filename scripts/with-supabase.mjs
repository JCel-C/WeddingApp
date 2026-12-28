// Usage: node scripts/with-supabase.mjs [command] [args...]
// Makes sure local Supabase is running, then runs the command with its settings.
import { ensureSupabase, start } from './lib.mjs'

const settings = ensureSupabase()
const command = process.argv.slice(2).join(' ')

if (command) {
  const child = start(command, { env: { ...process.env, ...settings.client, ...settings.server } })
  child.on('exit', (code) => process.exit(code ?? 1))
} else {
  console.log(`Local database is running at ${settings.client.NEXT_PUBLIC_SUPABASE_URL}`)
}
