import 'server-only'

export function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set. For local work, start with "pnpm dev" from the repository root.`)
  return value
}
