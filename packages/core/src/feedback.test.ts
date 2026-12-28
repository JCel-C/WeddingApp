import { expect, test } from 'vitest'
import { feedbackLink } from './feedback'

test('the feedback email asks people to leave out guests’ details', () => {
  const link = new URL(feedbackLink('team@example.com', 'guest'))
  expect(link.protocol + link.pathname).toBe('mailto:team@example.com')
  expect(link.searchParams.get('subject')).toMatch(/feedback \(guest\)$/)
  expect(link.searchParams.get('body')).toContain('Please leave out guests’ names')
})
