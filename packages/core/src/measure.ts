/** Reads metres as typed, with a point or a comma, into whole millimetres. */
export function metresToMm(text: string): number | null {
  const match = text.trim().match(/^(\d{1,3})(?:[.,](\d{1,3}))?$/)
  if (!match) return null
  return Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3, '0'))
}

export function mmToMetres(mm: number): string {
  return String(mm / 1000)
}
