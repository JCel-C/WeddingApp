import { describe, expect, test } from 'vitest'
import { finalNumbers, finalProblems, guestsWithNeeds, printScale, snapshotSchema, tablesToSet, versionChanges, type Snapshot } from './final'

const type = (id: string, name: string) =>
  ({ id, name, shape: 'round', widthMm: 1800, lengthMm: 1800, seats: 10, quantityOwned: 5 }) as const
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const [round, starter, main, soup, beef, risotto, t2, t10] = [1, 2, 3, 4, 5, 6, 7, 8].map(uuid) as [
  string, string, string, string, string, string, string, string,
]
const guest = (id: number, name: string, more: Partial<Snapshot['guests'][number]> = {}): Snapshot['guests'][number] => ({
  id: uuid(100 + id),
  name,
  household: 'The Moyos',
  invitedTo: 'both',
  ageGroup: 'adult',
  rsvp: 'attending',
  dietaryTags: [],
  allergyText: '',
  meals: { [starter]: soup, [main]: beef },
  seat: { tableId: t2, seatNumber: id },
  ...more,
})
const ready = (): Snapshot => ({
  format: 1,
  coupleNames: 'Zola & Kim',
  weddingDate: '2030-05-04',
  roomName: 'Hall',
  rules: { room: { widthMm: 12_000, lengthMm: 20_000, maxSeatedGuests: 100, obstacles: [] }, tableTypes: [type(round, 'Round')] },
  courses: [
    { id: starter, name: 'Starter', dishes: [{ id: soup, name: 'Soup' }] },
    { id: main, name: 'Main', dishes: [{ id: beef, name: 'Beef' }, { id: risotto, name: 'Risotto' }] },
  ],
  tables: [
    { id: t10, tableTypeId: round, label: 'Table 10', xMm: 8000, yMm: 3000, rotationDegrees: 0 },
    { id: t2, tableTypeId: round, label: 'Table 2', xMm: 3000, yMm: 3000, rotationDegrees: 0 },
  ],
  guests: [
    guest(1, 'Ada', { allergyText: ' Nuts!!\n (all)', seat: { tableId: t10, seatNumber: 1 } }),
    guest(2, 'Ben', { ageGroup: 'child', meals: { [starter]: soup, [main]: risotto }, dietaryTags: ['vegetarian'] }),
    guest(3, 'Cleo'),
    guest(4, 'Dan', { rsvp: 'declined', meals: {}, seat: null }),
  ],
})
const problems = (change: (snapshot: Snapshot) => void) => {
  const snapshot = ready()
  change(snapshot)
  return finalProblems(snapshot).map(({ kind, items }) => [kind, ...items])
}

describe('what stops the final numbers (rule 9)', () => {
  test('nothing, when everyone is sorted out', () => {
    expect(snapshotSchema.parse(ready())).toEqual(ready())
    expect(problems(() => {})).toEqual([])
  })
  test('names every guest who hasn’t replied', () => {
    expect(problems(({ guests }) => { guests[3]!.rsvp = 'pending' })).toEqual([['replies', 'Dan (The Moyos)']])
  })
  test('names every guest without a seat', () => {
    expect(problems(({ guests }) => { guests[0]!.seat = null; guests[2]!.seat = null })).toEqual([
      ['seats', 'Ada (The Moyos)', 'Cleo (The Moyos)'],
    ])
  })
  test('names every guest and course without a choice, also if the dish was withdrawn', () => {
    expect(problems(({ guests }) => { guests[0]!.meals = {}; guests[2]!.meals[main] = uuid(99) })).toEqual([
      ['meals', 'Ada (The Moyos): Starter, Main', 'Cleo (The Moyos): Main'],
    ])
  })
  test('lists everything about one guest at once', () => {
    expect(problems(({ guests }) => { guests[0]!.meals = {}; guests[0]!.seat = null; guests[3]!.rsvp = 'pending' }).map(([kind]) => kind)).toEqual(['replies', 'meals', 'seats'])
  })
  test('a menu, a course or a room that isn’t ready', () => {
    expect(problems((snapshot) => { snapshot.courses = [] })).toEqual([['no-menu']])
    expect(problems(({ courses }) => { courses[0]!.dishes = [] })).toEqual([['no-dishes', 'Starter']])
    expect(problems(({ rules }) => { rules.room = null })).toEqual([['no-room']])
    expect(problems(({ rules }) => { rules.room!.widthMm = 8000 })).toEqual([['plan', 'Table 10 doesn’t fit inside the room.']])
  })
  test('a wedding that nobody is coming to', () => {
    expect(problems((snapshot) => { snapshot.guests = [snapshot.guests[3]!] })).toEqual([['nobody-coming']])
  })
})

describe('numbers', () => {
  test('counts adults, children, dishes, needs and allergies', () => {
    const numbers = finalNumbers(ready())
    expect(numbers.coming).toEqual({ adults: 2, children: 1, total: 3 })
    expect(numbers).toMatchObject({ declined: 1, pending: 0, allergies: { total: 1 } })
    expect(numbers.courses[1]!.dishes).toEqual([
      { id: beef, name: 'Beef', adults: 2, children: 0, total: 2 },
      { id: risotto, name: 'Risotto', adults: 0, children: 1, total: 1 },
    ])
    expect(numbers.needs).toEqual([{ label: 'Vegetarian', adults: 0, children: 1, total: 1 }])
  })

  test('for every course, dish totals equal the guests who are coming, whenever the numbers can be submitted', () => {
    // A repeatable stream of made-up weddings.
    let seed = 7
    const pick = (below: number) => (seed = (seed * 48271) % 2147483647) % below
    let submittable = 0
    for (let round = 0; round < 2000; round++) {
      const snapshot = ready()
      const size = 1 + pick(4)
      snapshot.guests = Array.from({ length: size }, (_, index) => {
        const rsvp = (['attending', 'attending', 'attending', 'declined', 'pending'] as const)[pick(pick(3) ? 4 : 5)]!
        const meals: Record<string, string> = {}
        if (pick(12)) meals[starter] = soup
        if (pick(12)) meals[main] = pick(2) ? beef : risotto
        // Even a leftover choice of someone who isn't coming must not count.
        return guest(index + 1, `Guest ${index}`, { rsvp, meals, ageGroup: pick(3) ? 'adult' : 'child' })
      })
      const { coming, courses } = finalNumbers(snapshot)
      for (const course of courses) {
        const sum = (key: 'adults' | 'children' | 'total') => course.dishes.reduce((total, dish) => total + dish[key], 0)
        expect(sum('total') + course.missing).toBe(coming.total)
        if (finalProblems(snapshot).length > 0) continue
        submittable++
        expect([sum('adults'), sum('children'), sum('total')]).toEqual([coming.adults, coming.children, coming.total])
      }
    }
    expect(submittable).toBeGreaterThan(200)
  })
})

describe('sheets', () => {
  test('lists guests with a need or an allergy by table and seat, with their exact words', () => {
    const listed = guestsWithNeeds(ready())
    expect(listed.map(({ name, table, seat }) => [name, table, seat])).toEqual([['Ben', 'Table 2', 2], ['Ada', 'Table 10', 1]])
    expect(listed[1]!.allergyText).toBe(' Nuts!!\n (all)')
    expect(listed[0]).toMatchObject({ dishes: ['Soup', 'Risotto'], needs: ['Vegetarian'] })
  })
  test('counts the tables to put out', () => {
    const snapshot = ready()
    snapshot.rules.tableTypes.push(type(uuid(50), 'Unused'))
    const { tables, types } = tablesToSet(snapshot)
    expect(types.map(({ name, needed }) => [name, needed])).toEqual([['Round', 2]])
    expect(tables.map(({ label, seated }) => [label, seated.adults, seated.children])).toEqual([['Table 2', 1, 1], ['Table 10', 1, 0]])
  })
  test('picks the largest usual scale that fits the paper', () => {
    const paper = { widthMm: 180, lengthMm: 180 }
    expect(printScale({ widthMm: 12_000, lengthMm: 18_000 }, paper)).toBe(100)
    expect(printScale({ widthMm: 12_000, lengthMm: 18_001 }, paper)).toBe(125)
    expect(printScale({ widthMm: 200_000, lengthMm: 200_000 }, paper)).toBe(2000)
  })
})

describe('what changed between versions', () => {
  const changes = (change: (snapshot: Snapshot) => void) => {
    const after = ready()
    change(after)
    return versionChanges(ready(), after)
  }
  const lines = (list: { about: string; what: string; before: string; after: string }[]) =>
    list.map(({ about, what, before, after }) => `${about} | ${what} | ${before} | ${after}`)

  test('nothing', () => expect(changes(() => {})).toEqual({ numbers: [], guests: [], setup: [] }))
  test('a meal, and the totals it moves', () => {
    const { numbers, guests } = changes((after) => {
      after.guests[2]!.meals[main] = risotto
      after.guests[2]!.dietaryTags = ['vegetarian']
    })
    expect(lines(guests)).toEqual(['Cleo | Main | Beef | Risotto', 'Cleo | Dietary needs |  | Vegetarian'])
    expect(lines(numbers)).toEqual(['Numbers | Main: Beef | 2 | 1', 'Numbers | Main: Risotto | 1 | 2', 'Numbers | Vegetarian | 1 | 2'])
  })
  test('allergy words exactly, even if only a space differs', () => {
    const { guests } = changes((after) => { after.guests[0]!.allergyText = 'Nuts!!\n (all)' })
    expect(guests).toEqual([{ about: 'Ada', what: 'Allergies', before: ' Nuts!!\n (all)', after: 'Nuts!!\n (all)' }])
  })
  test('who joined and who left', () => {
    const { guests } = changes((after) => {
      after.guests[0]!.rsvp = 'declined'
      after.guests[2] = guest(9, 'Eve', { allergyText: 'Egg' })
    })
    expect(lines(guests)).toEqual([
      'Ada | Reply | Coming | Not coming',
      'Eve | Reply | Not on the list | Coming',
      'Eve | Age |  | Adult',
      'Eve | Starter |  | Soup',
      'Eve | Main |  | Beef',
      'Eve | Allergies |  | Egg',
      'Eve | Seat |  | Table 2, seat 9',
      'Cleo | Reply | Coming | Not on the list',
    ])
  })
  test('the room and its tables, without repeating a new name for each seat', () => {
    const { guests, setup } = changes((after) => {
      after.weddingDate = '2030-05-05'
      after.tables[1]!.label = 'Family'
      after.tables[0]!.xMm = 9000
      after.rules.tableTypes[0]!.seats = 12
    })
    expect(guests).toEqual([])
    expect(lines(setup)).toEqual([
      'Wedding | Date | 4 May 2030 | 5 May 2030',
      'Family | Name | Table 2 | Family',
      'Table 10 | Middle | 8 m from the left, 3 m from the top | 9 m from the left, 3 m from the top',
      'Round | Seats | 10 | 12',
    ])
  })
})

describe('guests invited to one part of the day', () => {
  const withParts = () => {
    const snapshot = ready()
    // Ben comes to the ceremony only. Cleo comes to the reception only.
    snapshot.guests[1] = { ...snapshot.guests[1]!, invitedTo: 'ceremony', meals: {}, seat: null, dietaryTags: [] }
    snapshot.guests[2]!.invitedTo = 'reception'
    return snapshot
  }

  test('a version from before this existed still reads, with everyone invited to both', () => {
    const old = { ...ready(), guests: ready().guests.map((each) => ({ ...each, invitedTo: undefined })) }
    expect(snapshotSchema.parse(old)).toEqual(ready())
  })
  test('ceremony guests need no meal or seat, but must reply', () => {
    const snapshot = withParts()
    expect(finalProblems(snapshot)).toEqual([])
    snapshot.guests[1]!.rsvp = 'pending'
    expect(finalProblems(snapshot).map(({ kind }) => kind)).toEqual(['replies'])
  })
  test('the kitchen counts reception guests, and the ceremony has its own count', () => {
    const numbers = finalNumbers(withParts())
    expect(numbers).toMatchObject({ hasParts: true, coming: { adults: 2, children: 0 }, ceremony: { adults: 1, children: 1 } })
    expect(numbers.courses.map(({ missing }) => missing)).toEqual([0, 0])
    expect(finalNumbers(ready())).toMatchObject({ hasParts: false, coming: { total: 3 }, ceremony: { total: 3 } })
  })
  test('a leftover allergy, meal or seat of a ceremony guest never reaches the kitchen or the tables', () => {
    const snapshot = ready()
    snapshot.guests[0]!.invitedTo = 'ceremony'
    expect(finalNumbers(snapshot).allergies.total).toBe(0)
    expect(guestsWithNeeds(snapshot).map(({ name }) => name)).toEqual(['Ben'])
    expect(tablesToSet(snapshot).tables.map(({ seated }) => seated.total)).toEqual([2, 0])
  })
  test('a change of part is listed', () => {
    const { guests, numbers } = versionChanges(ready(), withParts())
    expect(guests).toContainEqual({ about: 'Ben', what: 'Invited to', before: 'Ceremony and reception', after: 'Ceremony only' })
    expect(guests).toContainEqual({ about: 'Cleo', what: 'Invited to', before: 'Ceremony and reception', after: 'Reception only' })
    expect(numbers).toContainEqual({ about: 'Numbers', what: 'At the ceremony', before: '3', after: '2' })
  })
})
