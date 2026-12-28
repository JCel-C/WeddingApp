import { describe, expect, test } from 'vitest'
import { answersSchema, guestLinkWorks, noAnswers, replyProblems, replyState } from './replies'

const courses = [
  { id: 's', name: 'Starter', dishes: [] },
  { id: 'm', name: 'Main', dishes: [{ id: 'beef' }, { id: 'risotto' }] },
]
const ada = { ...noAnswers, id: 'a', name: 'Ada' }
const ben = { ...noAnswers, id: 'b', name: 'Ben' }

describe('replyProblems', () => {
  test('needs an answer for at least one person', () => {
    expect(replyProblems([ada, ben], courses)).toHaveLength(1)
    expect(replyProblems([{ ...ada, rsvp: 'declined' }, ben], courses)).toEqual([])
  })
  test('needs a dish for each course that has any, only from people who are coming', () => {
    const problem = [{ guestId: 'a', message: 'Ada: choose a dish for Main.' }]
    expect(replyProblems([{ ...ada, rsvp: 'attending' }], courses)).toEqual(problem)
    expect(replyProblems([{ ...ada, rsvp: 'attending', meals: { m: 'withdrawn' } }], courses)).toEqual(problem)
    expect(replyProblems([{ ...ada, rsvp: 'attending', meals: { m: 'beef' } }], courses)).toEqual([])
    expect(replyProblems([{ ...ada, rsvp: 'attending' }], [])).toEqual([])
  })
})

const wedding = { status: 'planning', date: '2030-05-04', timeZone: 'Africa/Johannesburg', rsvpDeadline: null }

describe('replyState', () => {
  test('closes after the deadline', () => {
    const withDeadline = { ...wedding, rsvpDeadline: '2030-04-04T21:59:59Z' }
    expect(replyState(withDeadline, new Date('2030-04-04T21:59:59Z'))).toBe('open')
    expect(replyState(withDeadline, new Date('2030-04-04T22:00:00Z'))).toBe('deadline-passed')
  })
  test('without a deadline, closes after the wedding day at the venue', () => {
    expect(replyState(wedding, new Date('2030-05-04T21:59:00Z'))).toBe('open')
    expect(replyState(wedding, new Date('2030-05-04T22:01:00Z'))).toBe('deadline-passed')
  })
  test('closes once finalised', () => {
    expect(replyState({ ...wedding, status: 'finalised' }, new Date('2030-01-01'))).toBe('finalised')
  })
})

test('links work until 30 days after the wedding, at the venue', () => {
  expect(guestLinkWorks(wedding, new Date('2030-06-03T21:59:00Z'))).toBe(true)
  expect(guestLinkWorks(wedding, new Date('2030-06-03T22:01:00Z'))).toBe(false)
})

test('allergy text is kept exactly as typed', () => {
  const allergyText = '  Peanuts,\neven TRACES!! '
  expect(answersSchema.parse({ ...noAnswers, allergyText }).allergyText).toBe(allergyText)
})
