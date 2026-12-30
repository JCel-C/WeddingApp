import { expect, test } from 'vitest'
import { calendarFile, dayParts, initials, invitationCardSchema, mapLink, parseTime, photosFor, programmeFor, toInvitationCard, twoNames } from './invitation'

test('times are read as people type them, and unclear ones are refused', () => {
  const read = { '15:00': '15:00', '9:30': '09:30', '15h00': '15:00', '15h': '15:00', '3pm': '15:00', '3.30 PM': '15:30', '12am': '00:00', '12 pm': '12:00', ' 00:15 ': '00:15' }
  for (const [typed, time] of Object.entries(read)) expect(parseTime(typed), typed).toBe(time)
  for (const typed of ['', '3', '25:00', '15:60', '13pm', '0am', 'three', '3:5', '15:00-16:00']) expect(parseTime(typed), typed).toBeNull()
})

test('two names get a line each, and anything else stays whole', () => {
  expect(twoNames('Zola & Kim')).toEqual(['Zola', 'Kim'])
  expect(twoNames('Thandi Nkosi and Marco Rossi')).toEqual(['Thandi Nkosi', 'Marco Rossi'])
  for (const names of ['Sandy Anderson', 'Zola', 'A & B & C', '& Kim']) expect(twoNames(names), names).toBeNull()
})

test('an unwritten invitation is empty, and every part has a limit', () => {
  const empty = toInvitationCard(null)
  expect(empty).toEqual({ message: '', startTime: null, address: '', receptionTime: null, receptionAddress: '', dressCode: '', programme: [], note: '' })
  const bad = [
    { startTime: '3pm' }, { message: 'x'.repeat(601) }, { programme: [{ time: '15:00', title: ' ' }] },
    { programme: Array.from({ length: 13 }, () => ({ time: '15:00', title: 'X' })) },
  ]
  for (const change of bad) expect(invitationCardSchema.safeParse({ ...empty, ...change }).success).toBe(false)
})

test('an address can’t add anything else to the map link', () => {
  const link = new URL(mapLink('1 Oak Rd,\nPaarl &api=2#x'))
  expect(link.origin).toBe('https://www.google.com')
  expect(link.searchParams.get('query')).toBe('1 Oak Rd, Paarl &api=2#x')
})

test('the calendar file has the venue’s time, and typed text can’t add lines to it', () => {
  const event = { id: 'w1', title: 'Zola, Kim; \\ wedding', date: '2030-05-04', startTime: '15:00', timeZone: 'Africa/Johannesburg', place: 'Hall\nEND:VEVENT', now: new Date('2030-01-02T03:04:05.678Z') }
  const lines = calendarFile(event).split('\r\n')
  expect(lines).toContain('DTSTART;TZID=Africa/Johannesburg:20300504T150000')
  expect(lines).toContain('DTSTAMP:20300102T030405Z')
  expect(lines).toContain('SUMMARY:Zola\\, Kim\\; \\\\ wedding')
  expect(lines).toContain('LOCATION:Hall\\nEND:VEVENT')
  expect(lines.filter((line) => line === 'END:VEVENT')).toHaveLength(1)
  expect(calendarFile({ ...event, startTime: null })).toContain('DTSTART;VALUE=DATE:20300504\r\n')
  const long = calendarFile({ ...event, place: 'é'.repeat(200) })
  expect(long.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  expect(long.replaceAll('\r\n ', '')).toContain('é'.repeat(200))
})

test('each guest gets the time and place of their own part of the day', () => {
  const venue = { address: 'Farm Road' }
  const card = { ...toInvitationCard(null), startTime: '15:00', address: 'Church Street' }
  // Without anything about the reception, the day is one event in one place.
  const whole = { address: 'Church Street', atVenue: true }
  expect(dayParts(card, venue, 'both')).toEqual([{ kind: 'wedding', time: '15:00', ...whole }])
  expect(dayParts(card, venue, 'ceremony')).toEqual([{ kind: 'ceremony', time: '15:00', ...whole }])
  expect(dayParts(card, venue, 'reception')).toEqual([{ kind: 'reception', time: null, ...whole }])

  const split = { ...card, receptionTime: '18:00' }
  const ceremony = { kind: 'ceremony', time: '15:00', address: 'Church Street', atVenue: false }
  const reception = { kind: 'reception', time: '18:00', address: 'Farm Road', atVenue: true }
  expect(dayParts(split, venue, 'both')).toEqual([ceremony, reception])
  expect(dayParts(split, venue, 'ceremony')).toEqual([ceremony])
  expect(dayParts(split, venue, 'reception')).toEqual([reception])
  expect(dayParts({ ...split, receptionAddress: 'Hall Lane' }, venue, 'reception')).toEqual([{ ...reception, address: 'Hall Lane', atVenue: false }])
})

test('guests see only their part of the programme, and older lines are for everyone', () => {
  const { programme } = invitationCardSchema.parse({
    ...toInvitationCard(null),
    programme: [{ time: '15:00', title: 'Vows', part: 'ceremony' }, { time: '16:00', title: 'Photos' }, { time: '18:00', title: 'Dinner', part: 'reception' }],
  })
  const titles = (invitedTo: 'both' | 'ceremony' | 'reception') =>
    programmeFor({ ...toInvitationCard(null), programme }, invitedTo).map(({ title }) => title)
  expect(titles('both')).toEqual(['Vows', 'Photos', 'Dinner'])
  expect(titles('ceremony')).toEqual(['Vows', 'Photos'])
  expect(titles('reception')).toEqual(['Photos', 'Dinner'])
})

test.each([
  ['Zola & Kim', 'Z & K'],
  ['zola and élise', 'Z & É'],
  ['The Mokoenas', 'T'],
  ['', ''],
])('the initials of %j are %j', (names, letters) => {
  expect(initials(names)).toBe(letters)
})

test('a part shows only its own photos, and none when it isn’t at the venue', () => {
  const part = { time: null, address: '', atVenue: true }
  expect(photosFor({ ...part, kind: 'wedding' })).toEqual(['ceremony', 'reception'])
  expect(photosFor({ ...part, kind: 'ceremony' })).toEqual(['ceremony'])
  expect(photosFor({ ...part, kind: 'reception' })).toEqual(['reception'])
  expect(photosFor({ ...part, kind: 'ceremony', atVenue: false })).toEqual([])
})
