// Starts apps/web/scripts/create-venue.ts with the local settings, or with
// another environment's if the first word is --staging or --alpha. It runs
// without a shell, so venue names can contain spaces and symbols.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { hostedEnvironments, root, settingsFor } from './lib.mjs'

const words = process.argv.slice(2)
const hosted = hostedEnvironments.find((name) => words[0] === `--${name}`)
if (hosted) words.shift()
const settings = settingsFor(hosted ?? 'local')
const args = ['--conditions=react-server', '--import', 'tsx', 'scripts/create-venue.ts', ...words]
const child = spawn(process.execPath, args, {
  cwd: join(root, 'apps', 'web'),
  stdio: 'inherit',
  env: { ...process.env, ...settings },
})
child.on('exit', (code) => process.exit(code ?? 1))
