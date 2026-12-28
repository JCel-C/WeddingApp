// Usage: pnpm test:backup
// Proves that a backup can be restored. It uses a second, temporary database on
// ports 54420 to 54429, so your local data is never touched.
import { ok, rejects, strictEqual } from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backUp, restore, summary } from './backup-lib.mjs'
import { fail, readStatus, root } from './lib.mjs'

const { createClient } = createRequire(join(root, 'supabase', 'package.json'))('@supabase/supabase-js')
const home = mkdtempSync(join(tmpdir(), 'backup-test-'))
if (/\s/.test(home)) fail('The temporary folder’s path has a space in it, which this test can’t use.')
const flags = `--workdir "${home}"`
const supabase = (command) => {
  const result = spawnSync(`pnpm exec supabase ${command} ${flags}`, { cwd: root, shell: true, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`"supabase ${command}" failed:\n${result.stderr.slice(-2000)}`)
}

try {
  cpSync(join(root, 'supabase', 'migrations'), join(home, 'supabase', 'migrations'), { recursive: true })
  cpSync(join(root, 'supabase', 'seed.sql'), join(home, 'supabase', 'seed.sql'))
  const config = readFileSync(join(root, 'supabase', 'config.jsonc'), 'utf8')
  const changed = config.replace('"project_id": "weddingapp"', '"project_id": "weddingapp-backup-test"').replaceAll(/\b5432(\d)\b/g, '5442$1')
  ok(changed.includes('weddingapp-backup-test') && !/\b5432\d\b/.test(changed), 'the copy must not use the real database')
  writeFileSync(join(home, 'supabase', 'config.jsonc'), changed)

  console.log('Starting a second, temporary database…')
  supabase('start -x studio,postgres-meta,mailpit,realtime,edge-runtime,logflare,vector,imgproxy,supavisor')
  const status = readStatus(flags)
  ok(status?.DB_URL.includes(':54422/'), 'the second database must be the one in use')
  const settings = { NEXT_PUBLIC_SUPABASE_URL: status.API_URL, SUPABASE_SECRET_KEY: status.SECRET_KEY, DATABASE_URL: status.DB_URL }

  // The sample data, plus a picture, because the samples have none.
  const store = createClient(status.API_URL, status.SECRET_KEY, { auth: { persistSession: false } }).storage.from('venue-assets')
  const picture = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64')
  for (const name of ['one/logo.webp', 'two/cover.webp']) {
    const { error } = await store.upload(name, picture, { contentType: 'image/webp' })
    if (error) throw error
  }

  const folder = join(home, 'backup')
  const saved = await backUp(settings, 'test', folder)
  console.log(`Backed up ${summary(saved)}.`)
  ok(saved.tables['public.guests'].length > 0 && saved.tables['auth.users'].length > 0)
  strictEqual(saved.files, 2)
  await rejects(restore(settings, folder), /already holds data/)

  console.log('Emptying that database, then restoring…')
  supabase('db reset --no-seed')
  // The reset restarts the file service, so wait until it answers.
  for (let tries = 0; (await store.list()).error; tries++) {
    ok(tries < 60, 'the file service must come back')
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  const damaged = join(home, 'damaged')
  cpSync(folder, damaged, { recursive: true })
  appendFileSync(join(damaged, 'data.sql'), '\n')
  await rejects(restore(settings, damaged), /damaged/)

  console.log(`Restored and compared ${summary(await restore(settings, folder))}.`)
  const { error } = await createClient(status.API_URL, status.PUBLISHABLE_KEY, { auth: { persistSession: false } })
    .auth.signInWithPassword({ email: 'admin@rosewood.example', password: 'local-password-only' })
  strictEqual(error, null, 'people can sign in after a restore')
  console.log('The backup was restored in full, and signing in works.')
} finally {
  try {
    supabase('stop --no-backup')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}
