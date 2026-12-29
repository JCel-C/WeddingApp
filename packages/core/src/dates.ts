/** Formats a plain date such as "2027-03-20" without shifting it to another day. */
export function formatPlainDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-ZA', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** The plain date, such as "2027-03-20", at a moment in a time zone. */
export function dateInZone(moment: string | Date, timeZone: string): string {
  // Swedish dates are written year-month-day.
  return new Date(moment).toLocaleDateString('sv-SE', { timeZone })
}

/** A moment in the venue's time zone, such as "28 Dec 2026, 14:05". */
export function formatMoment(moment: string | Date, timeZone: string): string {
  return new Date(moment).toLocaleString('en-ZA', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
}

/** Whole days from one plain date to another. Below 0 when the date has passed. */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)
}

/** The plain date some days later, or earlier when below 0. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)
}

/** How far away a plain date is, such as "In 12 days". */
export function countdown(date: string, today: string): string {
  const days = daysUntil(date, today)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}

/** The day of the week of a plain date, such as "Saturday". */
export function weekday(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-ZA', { timeZone: 'UTC', weekday: 'long' })
}
