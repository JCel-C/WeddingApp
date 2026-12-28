// Starts apps/web/scripts/create-venue.ts with the local settings. It runs
// without a shell, so venue names can contain spaces and symbols.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { ensureSupabase, root } from './lib.mjs'

const { client, server } = ensureSupabase()
const args = ['--conditions=react-server', '--import', 'tsx', 'scripts/create-venue.ts', ...process.argv.slice(2)]
const child = spawn(process.execPath, args, {
  cwd: join(root, 'apps', 'web'),
  stdio: 'inherit',
  env: { ...process.env, ...client, ...server },
})
child.on('exit', (code) => process.exit(code ?? 1))
