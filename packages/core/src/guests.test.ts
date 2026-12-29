import { describe, expect, test } from 'vitest'
import { importSchema, parseGuestList, repeatedNames, weddingProgress } from './guests'

const names = (text: string) => parseGuestList(text).map((household) => household.guests.map((guest) => guest.name))

describe('parseGuestList', () => {
  test('reads one household per line, however people are separated', () => {
    expect(
      names('Thandi Nkosi\nAnna Botha, Johan Botha\nPriya & Daniel\nLerato and Sam\nZola\tKim\nAbe; Bea; Cleo'),
    ).toEqual([
      ['Thandi Nkosi'],
      ['Anna Botha', 'Johan Botha'],
      ['Priya', 'Daniel'],
      ['Lerato', 'Sam'],
      ['Zola', 'Kim'],
      ['Abe', 'Bea', 'Cleo'],
    ])
  })
  test('skips blank lines, bullets, numbers and stray separators', () => {
    expect(names('\r\n- Anna\r\n• Johan\n12. Mia\n3) Leo\n , \nSam,,Kim,')).toEqual([
      ['Anna'],
      ['Johan'],
      ['Mia'],
      ['Leo'],
      ['Sam', 'Kim'],
    ])
  })
  test('keeps names that only contain a separator word', () => {
    expect(names('Sandy Anderson\nRolando Mandela\nAnne-Marie O’Brien')).toEqual([
      ['Sandy Anderson'],
      ['Rolando Mandela'],
      ['Anne-Marie O’Brien'],
    ])
  })
  test('marks children, and names an unnamed plus-one after their host', () => {
    expect(parseGuestList('Anna Botha, Mia (child)\nSam Dlamini +1\nKim plus one')).toEqual([
      {
        name: 'Anna Botha & Mia',
        guests: [
          { name: 'Anna Botha', ageGroup: 'adult' },
          { name: 'Mia', ageGroup: 'child' },
        ],
      },
      {
        name: 'Sam Dlamini & Guest of Sam Dlamini',
        guests: [
          { name: 'Sam Dlamini', ageGroup: 'adult' },
          { name: 'Guest of Sam Dlamini', ageGroup: 'adult' },
        ],
      },
      {
        name: 'Kim & Guest of Kim',
        guests: [
          { name: 'Kim', ageGroup: 'adult' },
          { name: 'Guest of Kim', ageGroup: 'adult' },
        ],
      },
    ])
  })
  test('gives nothing for empty text, and valid data for 150 lines', () => {
    expect(parseGuestList(' \n\n')).toEqual([])
    const list = Array.from({ length: 150 }, (_, index) => `Guest Number${index}`).join('\n')
    expect(importSchema.parse({ households: parseGuestList(list) }).households).toHaveLength(150)
  })
})

test('repeated names are found within the list and against existing guests', () => {
  expect(repeatedNames(parseGuestList('Anna\nJohan, anna\nMia'), ['MIA', 'Leo'])).toEqual(['anna', 'Mia'])
})

describe('weddingProgress', () => {
  const plan = { hasRoom: true, tables: 2, seated: 1, problems: 0 }
  const courses = [
    { id: 's', name: 'Starter', itemIds: ['soup'] },
    { id: 'm', name: 'Main', itemIds: ['beef', 'risotto'] },
  ]

  test('a new wedding needs a menu, guests and a room', () => {
    expect(weddingProgress({ courses: [], offeredItemIds: [], guests: [], plan: { hasRoom: false, tables: 0, seated: 0, problems: 0 } }).toDo).toEqual([
      { kind: 'no-menu' },
      { kind: 'add-guests' },
      { kind: 'no-room' },
    ])
  })
  test('counts replies and lists what is missing', () => {
    const progress = weddingProgress({
      courses,
      offeredItemIds: ['beef'],
      plan,
      guests: [
        { rsvp: 'attending', invitedTo: 'both', chosenCourseIds: ['m'] },
        { rsvp: 'attending', invitedTo: 'both', chosenCourseIds: [] },
        { rsvp: 'declined', invitedTo: 'both', chosenCourseIds: [] },
        { rsvp: 'pending', invitedTo: 'both', chosenCourseIds: [] },
      ],
    })
    expect(progress.replies).toEqual({ attending: 2, declined: 1, pending: 1 })
    expect(progress.toDo).toEqual([
      { kind: 'offer-dishes', courses: ['Starter'] },
      { kind: 'waiting-for-replies', guests: 1 },
      { kind: 'meals-missing', guests: 1 },
      { kind: 'seats-missing', guests: 1 },
    ])
  })
  test('tables come before seats, and a plan that no longer fits is pointed out', () => {
    const guests = [{ rsvp: 'attending' as const, invitedTo: 'both' as const, chosenCourseIds: ['s', 'm'] }]
    const toDo = (change: Partial<typeof plan>) =>
      weddingProgress({ courses, offeredItemIds: ['soup', 'beef'], guests, plan: { ...plan, seated: 0, ...change } }).toDo
    expect(toDo({ tables: 0 })).toEqual([{ kind: 'place-tables' }])
    expect(toDo({ problems: 2 })).toEqual([{ kind: 'fix-plan' }, { kind: 'seats-missing', guests: 1 }])
  })
  test('ceremony guests who are coming need no meal or seat', () => {
    const guests = [
      { rsvp: 'attending' as const, invitedTo: 'reception' as const, chosenCourseIds: ['s', 'm'] },
      { rsvp: 'attending' as const, invitedTo: 'ceremony' as const, chosenCourseIds: [] },
    ]
    expect(weddingProgress({ courses, offeredItemIds: ['soup', 'beef'], guests, plan })).toMatchObject({ toDo: [], dining: 1, replies: { attending: 2 } })
  })
  test('nothing is left once everyone has replied, chosen and has a seat', () => {
    const guests = [{ rsvp: 'attending' as const, invitedTo: 'both' as const, chosenCourseIds: ['s', 'm'] }]
    expect(weddingProgress({ courses, offeredItemIds: ['soup', 'beef'], guests, plan }).toDo).toEqual([])
  })
})
