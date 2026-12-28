import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))

// pnpm is a .cmd file on Windows, which Node can only start through a shell.
// Pass only fixed command text from this repository, because a shell reads it.
export function start(command, options = {}) {
  return spawn(command, { cwd: root, shell: true, stdio: 'inherit', ...options })
}

/** Stops a child we started, including the programs it started itself. */
export function stopTree(child) {
  if (child.exitCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill()
}

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function readStatus() {
  const result = spawnSync('pnpm exec supabase status -o json', { cwd: root, shell: true, encoding: 'utf8' })
  if (result.status !== 0) return null
  // Notices can surround the JSON, so take only the object.
  const json = result.stdout.slice(result.stdout.indexOf('{'), result.stdout.lastIndexOf('}') + 1)
  try {
    const status = JSON.parse(json)
    return status.API_URL && status.PUBLISHABLE_KEY ? status : null
  } catch {
    return null
  }
}

/**
 * Starts local Supabase if needed and returns the settings the apps read.
 * Only the public URL and publishable key are passed on, never the secret key.
 */
export function ensureSupabase() {
  let status = readStatus()
  if (!status) {
    const docker = spawnSync('docker', ['info'], { stdio: 'ignore' })
    if (docker.status !== 0) fail('Docker is not running. Start Docker Desktop, wait until it is ready, then try again.')

    console.log('Starting the local database. The first run downloads several images and can take a while.')
    const started = spawnSync('pnpm exec supabase start', { cwd: root, shell: true, stdio: 'inherit' })
    if (started.status !== 0) fail('The local database did not start. See the messages above.')
    status = readStatus()
    if (!status) fail('The local database started, but its settings could not be read. Run "pnpm exec supabase status".')
  }

  return {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    EXPO_PUBLIC_SUPABASE_URL: status.API_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  }
}
