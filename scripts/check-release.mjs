// Usage: pnpm check:release <staging|alpha>
// Checks that an environment's settings are complete and safe. Never prints a value.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ensureSupabase, fail, hostedEnvironments, root, settingsFor } from './lib.mjs'

const environment = process.argv[2]
if (!hostedEnvironments.includes(environment)) fail(`Usage: pnpm check:release <${hostedEnvironments.join('|')}>`)
const settings = settingsFor(environment)
const { client, server } = ensureSupabase()
const problems = []
const need = (name, rule, isRight) => {
  const value = settings[name]
  if (!value) problems.push(`${name} is missing.`)
  else if (!isRight(value)) problems.push(`${name} ${rule}.`)
}
const secure = (value) => /^https:\/\/[^/]+$/.test(value) && !/localhost|127\.0\.0\.1/.test(value)
const same = (name) => (value) => value === settings[name]

need('NEXT_PUBLIC_SUPABASE_URL', 'must be an https address with nothing after the name', secure)
need('EXPO_PUBLIC_SUPABASE_URL', 'must be the same as NEXT_PUBLIC_SUPABASE_URL', same('NEXT_PUBLIC_SUPABASE_URL'))
need('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'must be the publishable key, which starts with sb_publishable_', (value) => value.startsWith('sb_publishable_'))
need('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'must be the same as NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', same('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'))
need('SUPABASE_SECRET_KEY', 'must be the secret key, which starts with sb_secret_', (value) => value.startsWith('sb_secret_'))
need('APP_URL', 'must be an https address with nothing after the name', secure)
need('EXPO_PUBLIC_API_URL', 'must be the same as APP_URL', same('APP_URL'))
need('GUEST_LINK_SECRET', 'must be your own, with at least 32 random characters', (value) => value.length >= 32 && value !== server.GUEST_LINK_SECRET)
need('DATABASE_URL', 'must be the hosted database’s address', (value) => /^postgres(ql)?:\/\//.test(value) && value !== server.DATABASE_URL)
need('SMTP_URL', 'must be an encrypted address, which starts with smtps://', (value) => value.startsWith('smtps://'))
need('EMAIL_FROM', 'must be an address on your own domain', (value) => /@[^>]+\.[a-z]+>?$/.test(value) && !/\.example>?$/.test(value))
for (const prefix of ['NEXT', 'EXPO']) {
  need(`${prefix}_PUBLIC_APP_ENV`, `must be "${environment}"`, (value) => value === environment)
  need(`${prefix}_PUBLIC_SENTRY_DSN`, 'must be an address in Sentry’s EU region', (value) => /^https:\/\/\w+@o\d+\.ingest\.de\.sentry\.io\/\d+$/.test(value))
  need(`${prefix}_PUBLIC_FEEDBACK_EMAIL`, 'must be a real email address', (value) => /^[^\s@]+@[^\s@]+$/.test(value) && value !== client[`${prefix}_PUBLIC_FEEDBACK_EMAIL`])
}
// Names with PUBLIC in them are sent to everyone.
const secrets = ['SUPABASE_SECRET_KEY', 'GUEST_LINK_SECRET', 'DATABASE_URL', 'SMTP_URL'].map((name) => settings[name]).filter(Boolean)
for (const [name, value] of Object.entries(settings)) {
  if (/PUBLIC_/.test(name) && (secrets.includes(value) || /sb_secret_/.test(value))) problems.push(`${name} holds a secret, but everyone can read it.`)
}
const other = hostedEnvironments.find((name) => name !== environment)
if (existsSync(join(root, `.env.${other}`))) {
  const theirs = settingsFor(other)
  for (const name of ['GUEST_LINK_SECRET', 'SUPABASE_SECRET_KEY', 'DATABASE_URL']) {
    if (theirs[name] && theirs[name] === settings[name]) problems.push(`${name} is the same as in ${other}. Each environment needs its own.`)
  }
}
const { appId } = JSON.parse(readFileSync(join(root, 'packages', 'core', 'product.json'), 'utf8'))
if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(appId)) problems.push('The app ID in packages/core/product.json is not chosen yet.')

if (problems.length > 0) fail(`${environment} is not ready:\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
console.log(`The settings for ${environment} are complete.`)
