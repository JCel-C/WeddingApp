// A separate copy of the app that people elsewhere can try. See docs/FEEDBACK.md.
//   pnpm feedback:build                    makes the copy again, with new data, keys and passwords
//   pnpm feedback:start someone@mail.com   puts it online for these people only, until Ctrl+C
//   pnpm feedback:start --local            opens it on this computer only
//   pnpm feedback:stop                     stops its database, and keeps the data
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, randomInt } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { createGateway, mark, placeholder } from './feedback-gateway.mjs'
import { fail, readStatus, root, stopTree } from './lib.mjs'

const home = join(root, '.feedback')
const web = join(root, 'apps', 'web')
const webBuild = '.next-feedback'
const coupleFolder = join(home, 'couple')
const settingsFile = join(home, 'settings.json')
// The database copy takes 54520 to 54529.
const ports = { gateway: 3200, web: 3201, database: 54521 }
const flags = `--workdir "${home}"`
const supabase = (command) => spawnSync(`pnpm exec supabase ${command} ${flags}`, { cwd: root, shell: true, encoding: 'utf8' })
const startDatabase = () => {
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) fail('Docker is not running. Start Docker Desktop, then try again.')
  const result = supabase('start -x studio,postgres-meta,realtime,edge-runtime,logflare,vector,imgproxy,supavisor')
  if (result.status !== 0) fail(`The copy's database did not start:\n${result.stderr.slice(-1500)}`)
}

/** Without letters and digits that look alike, because people may have to type it. */
const password = () => Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('')).join('-')
const key = (kind) => `sb_${kind}_${randomBytes(24).toString('base64url')}`

const webSettings = (settings) => ({
  WEB_BUILD_DIR: webBuild,
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${ports.database}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: settings.publishableKey,
  NEXT_PUBLIC_FEEDBACK_EMAIL: '',
  NEXT_PUBLIC_SENTRY_DSN: '',
})

function run(command, env) {
  const result = spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', env: { ...process.env, ...env } })
  if (result.status !== 0) fail(`"${command}" failed:\n${(result.stdout + result.stderr).slice(-3000)}`)
}

function build() {
  if (/\s/.test(root)) fail('The project’s path has a space in it, which this can’t use.')
  console.log('Making a separate database, with its own keys and passwords…')
  if (existsSync(join(home, 'supabase', 'config.jsonc'))) supabase('stop --no-backup')
  rmSync(join(home, 'supabase'), { recursive: true, force: true })
  mkdirSync(join(home, 'supabase'), { recursive: true })
  const settings = {
    publishableKey: key('publishable'), secretKey: key('secret'),
    guestLinkSecret: randomBytes(32).toString('base64url'), password: password(),
  }
  writeFileSync(settingsFile, JSON.stringify(settings, null, 2))

  const source = readFileSync(join(root, 'supabase', 'config.jsonc'), 'utf8')
  const config = source
    .replace('"project_id": "weddingapp"', '"project_id": "weddingapp-feedback"')
    .replaceAll(/\b5432(\d)\b/g, '5452$1')
    .replace(/"auth": \{/, `"auth": {
    "jwt_secret": "${randomBytes(32).toString('hex')}",
    "publishable_key": "${settings.publishableKey}",
    "secret_key": "${settings.secretKey}",
    "signing_keys_path": "./signing_keys.json",`)
  if (!config.includes('weddingapp-feedback') || !config.includes(settings.secretKey) || /\b5432\d\b/.test(config)) fail('The copy must not use the real database.')
  writeFileSync(join(home, 'supabase', 'signing_keys.json'), '[]')
  writeFileSync(join(home, 'supabase', 'config.jsonc'), config)
  // Its own signing key too: the usual local one is the same on every computer.
  const made = supabase('gen signing-key --algorithm ES256 --append --yes')
  if (made.status !== 0 || JSON.parse(readFileSync(join(home, 'supabase', 'signing_keys.json'), 'utf8')).length !== 1) fail(`No signing key was made:\n${made.stderr}`)
  cpSync(join(root, 'supabase', 'migrations'), join(home, 'supabase', 'migrations'), { recursive: true })
  // The sample password is public, so it must not be in here.
  const seed = readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8').replaceAll('local-password-only', settings.password)
  writeFileSync(join(home, 'supabase', 'seed.sql'), seed + readFileSync(join(root, 'scripts', 'feedback-data.sql'), 'utf8'))
  startDatabase()

  console.log('Building the website and the couple’s app. This takes a few minutes…')
  // Next.js points these two files at the folder it builds in, so put them back.
  const kept = ['tsconfig.json', 'next-env.d.ts'].map((name) => join(web, name)).filter(existsSync).map((name) => [name, readFileSync(name)])
  try {
    run('pnpm --filter @repo/web build', webSettings(settings))
  } finally {
    for (const [name, bytes] of kept) writeFileSync(name, bytes)
  }
  rmSync(coupleFolder, { recursive: true, force: true })
  run('pnpm --filter @repo/mobile exec expo export --platform web --output-dir ../../.feedback/couple', {
    BUILD_FOR_TESTS: '1', COUPLE_PATH: '/couple',
    EXPO_PUBLIC_SUPABASE_URL: placeholder, EXPO_PUBLIC_API_URL: placeholder,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: settings.publishableKey, EXPO_PUBLIC_FEEDBACK_EMAIL: '', EXPO_PUBLIC_SENTRY_DSN: '',
  })

  const files = [join(web, webBuild, 'static'), coupleFolder].flatMap((folder) => readdirSync(folder, { recursive: true }).map((name) => join(folder, name)))
  const text = files.filter((name) => statSync(name).isFile()).map((name) => readFileSync(name, 'latin1')).join('\n')
  if (!text.includes(placeholder) || !text.includes(settings.publishableKey)) fail('The couple’s app was built with other settings. Run this again.')
  for (const secret of [settings.secretKey, settings.guestLinkSecret, settings.password]) if (text.includes(secret)) fail('A secret ended up in the apps. Nothing can go online.')
  console.log('\nThe copy is ready. Nothing is online.\nTry it here first: pnpm feedback:start --local\n')
}

async function waitFor(what, seconds, attempt) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; ) {
    const result = await attempt().catch(() => null)
    if (result) return result
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`${what} took too long.`)
}

async function open(people) {
  const local = people.length === 1 && people[0] === '--local'
  if (!local && (people.length === 0 || !people.every((one) => /^[^\s@*,"'&|<>^%]+@[^\s@*,"'&|<>^%]+\.[a-z]{2,}$/i.test(one)))) {
    fail('Give the email address of each person who may try it, such as:\n  pnpm feedback:start someone@mail.com you@mail.com\nOr try it on this computer only:\n  pnpm feedback:start --local')
  }
  if (!existsSync(settingsFile) || !existsSync(join(web, webBuild, 'BUILD_ID')) || !existsSync(coupleFolder)) fail('Make the copy first: pnpm feedback:build')
  const settings = JSON.parse(readFileSync(settingsFile, 'utf8'))
  const cloudflared = join(home, 'bin', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')
  if (!local && !existsSync(cloudflared)) fail(`Put Cloudflare’s program at ${cloudflared}. docs/FEEDBACK.md says where to get it.`)

  console.log('Starting the copy…')
  startDatabase()
  const status = readStatus(flags)
  if (status?.SECRET_KEY !== settings.secretKey || !status.API_URL.endsWith(`:${ports.database}`)) fail('The copy’s database has other keys. Run: pnpm feedback:build')

  const children = []
  const { server, state } = createGateway({ webPort: ports.web, databasePort: ports.database, coupleFolder, publishableKey: settings.publishableKey })
  let closing = false
  const close = (message) => {
    if (closing) return
    closing = true
    state.open = false
    children.forEach(stopTree)
    console.log(message ? `\n${message}` : '\nClosed. The links no longer work.')
    process.exit(message ? 1 : 0)
  }
  process.on('SIGINT', () => close())
  process.on('SIGTERM', () => close())
  // The window was closed.
  process.on('SIGHUP', () => close())
  server.on('error', () => close(`Port ${ports.gateway} is in use. Is the copy already open in another window?`))

  try {
    await new Promise((resolve) => server.listen(ports.gateway, '127.0.0.1', resolve))
    state.address = `http://localhost:${ports.gateway}`
    if (!local) {
      const allowed = people.flatMap((one) => ['--allowed-mail', one])
      const tunnel = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${ports.gateway}`, ...allowed], { cwd: home, stdio: ['ignore', 'pipe', 'pipe'] })
      children.push(tunnel)
      let said = ''
      for (const stream of [tunnel.stdout, tunnel.stderr]) stream.on('data', (text) => (said = (said + text).slice(-20_000)))
      tunnel.on('error', () => close('Cloudflare’s program did not start.'))
      tunnel.on('exit', () => close(`The tunnel stopped, so the links no longer work. It said:\n${said.slice(-1200)}`))
      state.address = await waitFor('Getting an address from Cloudflare', 60, async () => said.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0])
    }

    const site = spawn(process.execPath, [createRequire(join(web, 'package.json')).resolve('next/dist/bin/next'), 'start', '-p', String(ports.web), '-H', '127.0.0.1'], {
      cwd: web,
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env, ...webSettings(settings), NODE_ENV: 'production',
        SUPABASE_SECRET_KEY: settings.secretKey, GUEST_LINK_SECRET: settings.guestLinkSecret, APP_URL: state.address,
        // A test inbox on this computer. Nothing is really sent.
        SMTP_URL: 'smtp://127.0.0.1:54525', EMAIL_FROM: 'WeddingApp <no-reply@weddingapp.example>',
      },
    })
    children.push(site)
    site.on('exit', () => close('The website stopped.'))
    await waitFor('Starting the website', 60, async () => (await fetch(`http://127.0.0.1:${ports.web}/sign-in`)).ok)

    if (!local) {
      // Prove that a stranger is stopped before letting anyone in. Until then the gateway answers nobody.
      console.log('Checking that strangers can’t get in…')
      await waitFor('Checking the email lock', 90, async () => {
        const answer = await fetch(`${state.address}/sign-in`, { redirect: 'manual' })
        if (answer.headers.has(mark)) close('Stopped: Cloudflare let a stranger through without asking for an email address.')
        return [302, 303, 401, 403].includes(answer.status) || (answer.ok && /cloudflare/i.test(await answer.text()))
      })
    }
    state.open = true
    const guest = await guestLink(settings)

    console.log(`
${local ? 'Open on this computer only.' : `ONLINE for: ${people.join(', ')}\nCloudflare emails each of them a code to get in.`}

--- Send this ---
Venue:   ${state.address}/sign-in
         admin@rosewood.example
Couple:  ${state.address}/couple/
         couple1a@rosewood.example
Guest:   ${state.address}${guest}
         no sign-in needed
Password for the venue and the couple: ${settings.password}
All names in it are invented. Please don’t enter real people’s details.
-----------------

Invitation emails arrive only here: http://localhost:54524
Keep this window open. Press Ctrl+C to close it for everyone.`)
  } catch (error) {
    close(error.message)
  }
}

/** Signs in as the couple and asks for a household's link, as their app does. */
async function guestLink(settings) {
  const here = `http://127.0.0.1:${ports.gateway}`
  const ask = async (path, options = {}) => {
    const answer = await fetch(here + path, options)
    if (!answer.ok) throw new Error(`The copy isn’t working: ${path.split('?')[0]} answered ${answer.status}.`)
    return answer.json()
  }
  const { access_token: token } = await ask('/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'couple1a@rosewood.example', password: settings.password }),
  })
  const headers = { Authorization: `Bearer ${token}` }
  const [household] = await ask('/rest/v1/households?select=id,wedding_id&display_name=eq.The%20Pretend%20family', { headers })
  if (!household) return ' (the sample household was removed: share one from the couple’s app)'
  return (await ask(`/api/weddings/${household.wedding_id}/households/${household.id}/link`, { headers })).path
}

const [action, ...rest] = process.argv.slice(2)
if (action === 'build') build()
else if (action === 'start') await open(rest)
else if (action === 'stop') {
  if (supabase('stop').status !== 0) fail('The copy’s database did not stop.')
  console.log('Stopped. Its data is kept.')
} else fail('Use pnpm feedback:build, feedback:start or feedback:stop.')
