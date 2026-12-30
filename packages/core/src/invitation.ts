import { z } from 'zod'
import { invitedToSchema, type InvitedTo } from './replies'
import { weddingAddress } from './venue-details'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter each time like 15:00.')
const text = (most: number, message: string) => z.string().trim().max(most, message)

/** What a couple tells their guests, beside the names, the date and the venue. All of it is optional. */
export const invitationCardSchema = z.object({
  message: text(600, 'Keep your message under 600 characters.'),
  /** When the ceremony starts, such as "15:00", and where. */
  startTime: time.nullable(),
  address: text(300, 'Use a shorter address.'),
  receptionTime: time.nullable(),
  receptionAddress: text(300, 'Use a shorter address.'),
  dressCode: text(100, 'Use a shorter dress code.'),
  programme: z
    .array(
      z.object({
        time,
        title: z.string().trim().min(1, 'Say what happens at each time.').max(100, 'Use shorter names in the programme.'),
        /** Only guests invited to this part see the line. Older lines have none. */
        part: invitedToSchema.default('both'),
      }),
    )
    .max(12, 'Keep the programme to 12 lines.'),
  note: text(600, 'Keep the note under 600 characters.'),
})
export type InvitationCard = z.infer<typeof invitationCardSchema>

export const saveInvitationSchema = z.object({
  /** The version that was loaded, or 0 when nothing was written yet. */
  version: z.number().int().min(0),
  data: invitationCardSchema,
})

export const invitationColumns = 'message, start_time, address, reception_time, reception_address, dress_code, programme, note, version' as const

interface CardRow {
  message: string
  start_time: string | null
  address: string
  reception_time: string | null
  reception_address: string
  dress_code: string
  programme: unknown
  note: string
}

/** Without a row, nothing was written yet. */
export function toInvitationCard(row: CardRow | null): InvitationCard {
  return invitationCardSchema.parse({
    message: row?.message ?? '',
    startTime: row?.start_time ?? null,
    address: row?.address ?? '',
    receptionTime: row?.reception_time ?? null,
    receptionAddress: row?.reception_address ?? '',
    dressCode: row?.dress_code ?? '',
    programme: row?.programme ?? [],
    note: row?.note ?? '',
  })
}

export interface DayPart {
  /** "wedding" is the whole day in one place, when the couple said nothing about the reception. */
  kind: 'wedding' | 'ceremony' | 'reception'
  time: string | null
  address: string
  /** Somewhere else, such as a church, the venue's name would be wrong. */
  atVenue: boolean
}

/** When and where a guest should be. It never mentions a part they aren't invited to. */
export function dayParts(card: InvitationCard, venue: { address: string }, invitedTo: InvitedTo): DayPart[] {
  if (card.receptionTime === null && card.receptionAddress === '') {
    const place = { address: weddingAddress(card, venue), atVenue: true }
    // Someone invited only to the reception shouldn't learn when the ceremony is.
    if (invitedTo === 'reception') return [{ kind: 'reception', time: null, ...place }]
    return [{ kind: invitedTo === 'both' ? 'wedding' : 'ceremony', time: card.startTime, ...place }]
  }
  const place = (typed: string) => ({ address: typed || venue.address, atVenue: typed === '' || typed === venue.address })
  const ceremony: DayPart = { kind: 'ceremony', time: card.startTime, ...place(card.address) }
  const reception: DayPart = { kind: 'reception', time: card.receptionTime, ...place(card.receptionAddress) }
  return invitedTo === 'both' ? [ceremony, reception] : [invitedTo === 'ceremony' ? ceremony : reception]
}

/** The lines of the programme for a guest's part of the day. */
export const programmeFor = ({ programme }: InvitationCard, invitedTo: InvitedTo) =>
  programme.filter(({ part }) => invitedTo === 'both' || part === 'both' || part === invitedTo)

/** Which of the venue's photos go with a part. None when it is somewhere else, such as a church. */
export function photosFor({ kind, atVenue }: DayPart): ('ceremony' | 'reception')[] {
  if (!atVenue) return []
  return kind === 'wedding' ? ['ceremony', 'reception'] : [kind]
}

/** What someone is invited to, as in "The wedding of Zola & Kim". */
export const occasion: Record<InvitedTo, string> = {
  both: 'wedding',
  ceremony: 'wedding ceremony',
  reception: 'wedding reception',
}

/** Reads a time as people type it: "15:00", "15h00", "3pm" or "3.30 pm". null if it isn't clear. */
export function parseTime(typed: string): string | null {
  const found = /^(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(am|pm|h)?$/i.exec(typed.trim())
  if (!found) return null
  const [, hour, minutes, half] = found
  const half12 = half?.toLowerCase()
  // "3" alone could be the middle of the night.
  if (minutes === undefined && half12 === undefined) return null
  let hours = Number(hour)
  if (half12 === 'am' || half12 === 'pm') {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (half12 === 'pm' ? 12 : 0)
  }
  const clock = `${String(hours).padStart(2, '0')}:${minutes ?? '00'}`
  return time.safeParse(clock).success ? clock : null
}

/** "Zola & Kim" as two names, so each can have a line of its own. null if it isn't clearly two. */
export function twoNames(coupleNames: string): [string, string] | null {
  const names = coupleNames.split(/\s+(?:&|and|\+)\s+/i).map((name) => name.trim())
  return names.length === 2 && names[0] && names[1] ? [names[0], names[1]] : null
}

/** The first letters of the couple's names, such as "Z & K". */
export const initials = (coupleNames: string): string =>
  (twoNames(coupleNames) ?? [coupleNames.trim()]).map((name) => [...name][0]?.toLocaleUpperCase('en') ?? '').join(' & ')

/** Opens the maps app on most phones. */
export const mapLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.replace(/\s+/g, ' '))}`

/** The wedding as a calendar file. Without a start time it takes the whole day. */
export function calendarFile(event: {
  id: string
  title: string
  date: string
  startTime: string | null
  timeZone: string
  place: string
  /** When this file is made. */
  now: Date
}): string {
  const plain = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
  const day = event.date.replaceAll('-', '')
  const start = event.startTime
    ? `DTSTART;TZID=${event.timeZone}:${day}T${event.startTime.replace(':', '')}00`
    : `DTSTART;VALUE=DATE:${day}`
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wedding invitation//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}`,
    `DTSTAMP:${event.now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    start,
    `SUMMARY:${plain(event.title)}`,
    `LOCATION:${plain(event.place)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}

/** Calendar lines hold at most 75 bytes, and the rest continues after a space. */
function fold(line: string): string {
  const parts: string[] = ['']
  let size = 0
  for (const character of line) {
    const bytes = new TextEncoder().encode(character).length
    if (size + bytes > 74) {
      parts.push('')
      size = 0
    }
    parts[parts.length - 1] += character
    size += bytes
  }
  return parts.join('\r\n ')
}
