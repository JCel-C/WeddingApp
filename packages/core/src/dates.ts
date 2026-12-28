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
