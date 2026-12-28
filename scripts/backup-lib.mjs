import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, sep } from 'node:path'
import { ensureSupabase, root } from './lib.mjs'

const { createClient } = createRequire(join(root, 'supabase', 'package.json'))('@supabase/supabase-js')
const bucket = 'venue-assets'
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Problems written for the person running the command. */
export class BackupError extends Error {}

/** Runs a program from the database's own container, so nothing else needs installing. */
function inContainer(databaseUrl, command, input) {
  const url = new URL(databaseUrl)
  const local = ['127.0.0.1', 'localhost'].includes(url.hostname)
  if (!local) {
    ensureSupabase()
    url.searchParams.set('sslmode', 'require')
  }
  const port = local ? url.port : '54322'
  const found = spawnSync('docker', ['ps', '--filter', `publish=${port}`, '--format', '{{.Names}}'], { encoding: 'utf8' })
  const container = found.stdout?.trim().split('\n')[0]
  if (!container) throw new BackupError(`No local database is running on port ${port}.`)
  if (local) Object.assign(url, { hostname: '127.0.0.1', port: '5432' })

  // The address holds a password, so it goes in as a setting and never as text on the command line.
  const result = spawnSync('docker', ['exec', '-i', '-e', 'DB', container, 'sh', '-c', command], {
    input,
    encoding: 'utf8',
    maxBuffer: 1024 ** 3,
    env: { ...process.env, DB: url.toString() },
  })
  // The details could quote someone's data, so show only which step failed.
  if (result.status !== 0) {
    const problem = result.stderr?.split('\n').find((line) => /error/i.test(line))?.replace(/(DETAIL|CONTEXT).*/, '')
    throw new BackupError(`The database refused: ${problem ?? 'no reason given'}`)
  }
  return result.stdout
}

const query = (settings, sql) => inContainer(settings.DATABASE_URL, 'psql "$DB" -X -A -t -v ON_ERROR_STOP=1', sql).trim()

/** Everything people entered, and their sign-ins. The tables themselves come from the migrations. */
const dump = (settings) =>
  inContainer(settings.DATABASE_URL, `pg_dump "$DB" --data-only --no-owner --no-privileges -t 'public.*' -t auth.users -t auth.identities`)

const migrations = (settings) =>
  query(settings, 'select version from supabase_migrations.schema_migrations order by version').split(/\s+/)

/** The rows of each table in a dump, in an order that doesn't depend on how they are stored. */
export function rowsOf(sql) {
  const tables = {}
  for (const [, table, rows] of sql.matchAll(/^COPY (\S+) .*? FROM stdin;\r?\n([\s\S]*?)^\\\.$/gm)) {
    tables[table] = rows.split('\n').filter(Boolean).sort()
  }
  return tables
}

const storage = (settings) =>
  createClient(settings.NEXT_PUBLIC_SUPABASE_URL, settings.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }).storage.from(bucket)

async function filePaths(store, folder = '') {
  const paths = []
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await store.list(folder, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error) throw new BackupError('Could not list the pictures.')
    for (const { name, id } of data) {
      if (!/^[\w-][\w.-]*$/.test(name)) throw new BackupError('A picture has an unexpected name.')
      const path = folder ? `${folder}/${name}` : name
      // Only files have an ID. The rest are folders.
      if (id) paths.push(path)
      else paths.push(...(await filePaths(store, path)))
    }
    if (data.length < 100) return paths
  }
}

async function readFile(store, path) {
  const { data, error } = await store.download(path)
  if (error) throw new BackupError(`Could not read the picture ${path}.`)
  return { bytes: Buffer.from(await data.arrayBuffer()), type: data.type }
}

/** Saves a copy of an environment in a new folder. */
export async function backUp(settings, environment, folder) {
  const sql = dump(settings)
  const store = storage(settings)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'data.sql'), sql)
  const files = {}
  for (const path of await filePaths(store)) {
    const { bytes, type } = await readFile(store, path)
    const target = join(folder, 'files', path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, bytes)
    files[path] = { type, sha256: sha256(bytes) }
  }
  // Written last, so a folder without it is a backup that didn't finish.
  const manifest = { environment, takenAt: new Date().toISOString(), migrations: migrations(settings), dataSha256: sha256(sql), files }
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2))
  return { tables: rowsOf(sql), files: Object.keys(files).length }
}

/** Puts a backup into an empty environment, then reads everything back to compare it. */
export async function restore(settings, folder) {
  let manifest, sql
  try {
    manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
    sql = readFileSync(join(folder, 'data.sql'), 'utf8')
  } catch {
    throw new BackupError('That folder does not hold a finished backup.')
  }
  // Check the whole backup before changing anything.
  if (sha256(sql) !== manifest.dataSha256) throw new BackupError('This backup is damaged: data.sql has changed.')
  const saved = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.parentPath.startsWith(join(folder, 'files')))
    .map((entry) => relative(join(folder, 'files'), join(entry.parentPath, entry.name)).split(sep).join('/'))
  if (saved.sort().join() !== Object.keys(manifest.files).sort().join()) throw new BackupError('This backup is damaged: pictures are missing or extra.')
  const pictures = Object.entries(manifest.files).map(([path, { type, sha256: expected }]) => {
    const bytes = readFileSync(join(folder, 'files', path))
    if (sha256(bytes) !== expected) throw new BackupError(`This backup is damaged: ${path} has changed.`)
    return { path, type, bytes, expected }
  })
  if (migrations(settings).join() !== manifest.migrations.join()) {
    throw new BackupError('The database has different migrations from the backup. Use the same version of the project for both.')
  }
  if (query(settings, 'select (select count(*) from public.venues) + (select count(*) from auth.users)') !== '0') {
    throw new BackupError('This environment already holds data. A backup can only be restored into an empty one.')
  }

  // Pictures first: if one fails, the database is still empty and this can be run again.
  const store = storage(settings)
  for (const { path, type, bytes, expected } of pictures) {
    const { error } = await store.upload(path, bytes, { contentType: type, upsert: true })
    if (error) throw new BackupError(`Could not restore the picture ${path}: ${error.message}.`)
    if (sha256((await readFile(store, path)).bytes) !== expected) throw new BackupError(`The restored picture ${path} is different.`)
  }

  // All or nothing. Rows arrive table by table, so links between them are checked afterwards by comparing.
  inContainer(
    settings.DATABASE_URL,
    'psql "$DB" -X -q -v ON_ERROR_STOP=1 --single-transaction',
    `set session_replication_role = replica;\n${sql}\nset session_replication_role = origin;\n`,
  )
  const tables = rowsOf(sql)
  if (JSON.stringify(rowsOf(dump(settings))) !== JSON.stringify(tables)) throw new BackupError('The restored data is different from the backup.')
  return { tables, files: pictures.length }
}

export const summary = ({ tables, files }) =>
  `${tables['public.venues']?.length ?? 0} venues, ${tables['public.weddings']?.length ?? 0} weddings, ` +
  `${tables['public.guests']?.length ?? 0} guests, ${tables['auth.users']?.length ?? 0} sign-ins and ${files} pictures`
