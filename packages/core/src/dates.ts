/** Formats a plain date such as "2027-03-20" without shifting it to another day. */
export function formatPlainDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-ZA', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
