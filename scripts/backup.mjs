// Usage: pnpm backup <local|staging|alpha>
// Saves the data, sign-ins and pictures in a new folder under backups/.
import { join, relative } from 'node:path'
import { BackupError, backUp, summary } from './backup-lib.mjs'
import { fail, root, settingsFor } from './lib.mjs'

const environment = process.argv[2]
const settings = settingsFor(environment)
const folder = join(root, 'backups', `${environment}-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}`)
try {
  const saved = await backUp(settings, environment, folder)
  console.log(`Saved ${summary(saved)} in ${relative(root, folder)}`)
  console.log('It holds guests’ names, dietary needs and allergies. Keep it private.')
} catch (error) {
  if (error instanceof BackupError) fail(error.message)
  throw error
}
