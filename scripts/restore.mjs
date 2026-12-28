// Usage: pnpm restore <local|staging|alpha> <backup folder>
// Works only on an environment that is up to date and holds no data yet.
import { resolve } from 'node:path'
import { BackupError, restore, summary } from './backup-lib.mjs'
import { fail, settingsFor } from './lib.mjs'

const [environment, folder] = process.argv.slice(2)
if (!folder) fail('Usage: pnpm restore <local|staging|alpha> <backup folder>')
try {
  const restored = await restore(settingsFor(environment), resolve(folder))
  console.log(`Restored and checked ${summary(restored)}. Everyone needs to sign in again.`)
} catch (error) {
  if (error instanceof BackupError) fail(error.message)
  throw error
}
