// Usage: pnpm check:secrets [--history]
// Looks for secrets in the project's files and in any built web or phone app.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ensureSupabase, fail, root } from './lib.mjs'

const git = (...args) => {
  const result = spawnSync('git', args, { cwd: root, maxBuffer: 1024 ** 3 })
  if (result.status !== 0) fail('Git could not list the project’s files.')
  return result.stdout
}
const filesIn = (folder) =>
  readdirSync(join(root, folder), { recursive: true }).map((name) => join(folder, name)).filter((name) => statSync(join(root, name)).isFile())

const shapes = {
  // The exact shape, because Supabase's own library mentions how these keys start.
  'a Supabase secret key': /sb_secret_(?=\S*\d)[A-Za-z0-9_-]{22}_[A-Za-z0-9_-]{8}/,
  // The role inside an older key, whichever way its three letters line up in base64.
  'a service-role key': /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*(?:c2VydmljZV9yb2xl|NlcnZpY2Vfcm9sZ|zZXJ2aWNlX3JvbG)/,
  'a private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/]{20}/,
  'a Resend key': /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/,
  'a Sentry token': /\bsntr[a-z]s_[A-Za-z0-9+/=_-]{30,}/,
  'a database password': /postgres(?:ql)?:\/\/[^\s:/@'"`$]+:(?!postgres@)[^\s@'"`$]{8,}@/,
}
const problems = []
const look = (where, bytes, extra = {}) => {
  const text = bytes.toString('latin1')
  for (const [what, shape] of Object.entries(shapes)) if (shape.test(text)) problems.push(`${where}: ${what}`)
  for (const [what, value] of Object.entries(extra)) if (text.includes(value)) problems.push(`${where}: the value of ${what}`)
}

const tracked = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').toString().split('\0').filter((name) => name && existsSync(join(root, name)))
for (const name of tracked) {
  if (/(^|\/)\.env(\.|$)/.test(name) && !name.endsWith('.env.example')) problems.push(`${name}: a settings file that Git would keep`)
  look(name, readFileSync(join(root, name)))
}
if (process.argv.includes('--history')) look('Git history', git('log', '-p', '--all', '--text', '--', ':!pnpm-lock.yaml'))

// Bundles are read by strangers, so no server setting may be in them, not even a local one.
const { server } = ensureSupabase()
const { SUPABASE_SECRET_KEY, DATABASE_URL, GUEST_LINK_SECRET, SMTP_URL } = server
const bundles = ['apps/web/.next/static', 'apps/mobile/dist'].filter((folder) => existsSync(join(root, folder)))
for (const name of bundles.flatMap(filesIn)) {
  look(name, readFileSync(join(root, name)), {
    SUPABASE_SECRET_KEY, DATABASE_URL, GUEST_LINK_SECRET, SMTP_URL,
    'a server setting’s name': 'SUPABASE_SECRET_KEY',
  })
}

if (problems.length > 0) fail(`Found secrets:\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
console.log(`No secrets in ${tracked.length} project files or in: ${bundles.join(', ') || 'any bundle, because none is built'}.`)
