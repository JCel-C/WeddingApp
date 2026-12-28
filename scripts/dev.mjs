// Starts the database, the web app and the mobile app in one terminal.
import { ensureSupabase, start, stopTree } from './lib.mjs'

const { client, server } = ensureSupabase()
const mobileEnv = { ...process.env, ...client }
const webEnv = { ...mobileEnv, ...server }

console.log('\nWeb app: http://localhost:3100')
console.log(`Test inbox: ${server.MAILPIT_URL}`)
console.log('Mobile app: scan the QR code below with Expo Go\n')

// Expo keeps the keyboard, so its shortcuts (such as "r" to reload) work.
const children = [
  start('pnpm --filter @repo/web dev', { env: webEnv, stdio: ['ignore', 'inherit', 'inherit'] }),
  start('pnpm --filter @repo/mobile dev', { env: mobileEnv }),
]

// Ctrl+C reaches both apps directly. If either one stops by itself, stop with it.
process.on('SIGINT', () => {})
for (const child of children) {
  child.on('exit', (code) => {
    for (const other of children) if (other !== child) stopTree(other)
    process.exit(code ?? 0)
  })
}
