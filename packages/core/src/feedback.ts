import product from '../product.json'

/** Opens an email to us. It never says which wedding or guest it came from. */
export function feedbackLink(address: string, from: 'venue' | 'couple' | 'guest'): string {
  const subject = `${product.name} feedback (${from})`
  const body = [
    'What were you doing, and what happened?',
    '',
    '',
    'Please leave out guests’ names, dietary needs and allergies.',
  ].join('\r\n')
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
