import { z } from 'zod'
import { formatPlainDate } from './dates'
import { ageGroupSchema } from './guests'
import { layoutProblems, layoutTableSchema } from './layout'
import { mmToMetres } from './measure'
import { answersSchema, dietaryNeedLabels, invitedToLabels, invitedToSchema, isFed } from './replies'
import { dietaryTags } from './setup'

/**
 * Everything about a wedding at one moment. The database makes it, the checks
 * below read it, and a submitted version keeps it unchanged.
 */
export const snapshotSchema = z.object({
  format: z.literal(1),
  coupleNames: z.string(),
  weddingDate: z.string(),
  roomName: z.string().nullable(),
  rules: z.object({
    room: z
      .object({
        widthMm: z.number(),
        lengthMm: z.number(),
        maxSeatedGuests: z.number(),
        obstacles: z.array(
          z.object({ label: z.string(), xMm: z.number(), yMm: z.number(), widthMm: z.number(), lengthMm: z.number() }),
        ),
      })
      .nullable(),
    tableTypes: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        shape: z.enum(['round', 'rectangular']),
        widthMm: z.number(),
        lengthMm: z.number(),
        seats: z.number(),
        quantityOwned: z.number(),
      }),
    ),
  }),
  courses: z.array(
    z.object({ id: z.string(), name: z.string(), dishes: z.array(z.object({ id: z.string(), name: z.string() })) }),
  ),
  tables: z.array(layoutTableSchema.extend({ id: z.string(), label: z.string() })),
  guests: z.array(
    answersSchema.extend({
      id: z.string(),
      name: z.string(),
      household: z.string(),
      // Versions from before this existed don't have it.
      invitedTo: invitedToSchema.default('both'),
      ageGroup: ageGroupSchema,
      allergyText: z.string(),
      seat: z.object({ tableId: z.string(), seatNumber: z.number() }).nullable(),
    }),
  ),
})
export type Snapshot = z.infer<typeof snapshotSchema>
type SnapshotGuest = Snapshot['guests'][number]

export interface FinalProblem {
  kind: 'no-menu' | 'no-dishes' | 'nobody-coming' | 'replies' | 'meals' | 'no-room' | 'plan' | 'seats'
  title: string
  /** Exactly who, or what. */
  items: string[]
}

const attends = (guest: SnapshotGuest) => guest.rsvp === 'attending'
/** Reception guests who are coming: the ones who are fed and seated. */
const coming = (snapshot: Snapshot) => snapshot.guests.filter((guest) => attends(guest) && isFed(guest))
/** Whether anyone is invited to only one part of the day. */
const hasParts = (snapshot: Snapshot) => snapshot.guests.some((guest) => guest.invitedTo !== 'both')
const missingCourses = (snapshot: Snapshot, guest: SnapshotGuest) =>
  snapshot.courses.filter(({ id, dishes }) => dishes.length > 0 && !dishes.some((dish) => dish.id === guest.meals[id]))

/** Everything that stops the final numbers from being submitted (rule 9). */
export function finalProblems(snapshot: Snapshot): FinalProblem[] {
  const { courses, guests, rules, tables } = snapshot
  const attending = coming(snapshot)
  const who = (guest: SnapshotGuest) =>
    guest.household === guest.name ? guest.name : `${guest.name} (${guest.household})`

  const problems: FinalProblem[] = []
  const add = (kind: FinalProblem['kind'], title: string, items: string[] = []) => problems.push({ kind, title, items })
  const addAny = (kind: FinalProblem['kind'], title: string, items: string[]) => items.length > 0 && add(kind, title, items)

  if (courses.length === 0) add('no-menu', 'Your venue hasn’t set your menu yet')
  addAny('no-dishes', 'Choose dishes to offer', courses.filter(({ dishes }) => dishes.length === 0).map(({ name }) => name))
  addAny('replies', 'Still to reply', guests.filter((guest) => guest.rsvp === 'pending').map(who))
  if (!guests.some(attends)) add('nobody-coming', 'Nobody is coming yet')
  addAny(
    'meals',
    'Missing a meal choice',
    attending.flatMap((guest) => {
      const missing = missingCourses(snapshot, guest).map((course) => course.name)
      return missing.length > 0 ? [`${who(guest)}: ${missing.join(', ')}`] : []
    }),
  )
  if (!rules.room) add('no-room', 'Your venue hasn’t chosen your room yet')
  else addAny('plan', 'The room plan needs fixing', layoutProblems(rules, tables).map(({ message }) => message))
  addAny('seats', 'Without a seat', attending.filter((guest) => !guest.seat).map(who))
  return problems
}

const countPeople = (guests: SnapshotGuest[]) => {
  const children = guests.filter((guest) => guest.ageGroup === 'child').length
  return { adults: guests.length - children, children, total: guests.length }
}
export type PeopleCount = ReturnType<typeof countPeople>

/** What the kitchen counts, and who comes to each part of the day. */
export function finalNumbers(snapshot: Snapshot) {
  const attending = coming(snapshot)
  const reply = (rsvp: string) => snapshot.guests.filter((guest) => guest.rsvp === rsvp).length
  return {
    /** To the reception. */
    coming: countPeople(attending),
    ceremony: countPeople(snapshot.guests.filter((guest) => attends(guest) && guest.invitedTo !== 'reception')),
    hasParts: hasParts(snapshot),
    declined: reply('declined'),
    pending: reply('pending'),
    courses: snapshot.courses.map(({ id, name, dishes }) => {
      const counted = dishes.map((dish) => ({
        ...dish,
        ...countPeople(attending.filter((guest) => guest.meals[id] === dish.id)),
      }))
      const chosen = countPeople(attending.filter((guest) => dishes.some((dish) => dish.id === guest.meals[id])))
      return { id, name, dishes: counted, chosen, missing: attending.length - chosen.total }
    }),
    needs: dietaryTags
      .map((tag) => ({
        label: dietaryNeedLabels[tag],
        ...countPeople(attending.filter((guest) => guest.dietaryTags.includes(tag))),
      }))
      .filter(({ total }) => total > 0),
    allergies: countPeople(attending.filter(hasAllergy)),
  }
}
export type FinalNumbers = ReturnType<typeof finalNumbers>

/** What the couple's app gets when it asks whether they can submit. */
export interface Readiness {
  finalised: boolean
  problems: FinalProblem[]
  numbers: FinalNumbers
  latest: { number: number; submittedAt: string } | null
}

const hasAllergy = (guest: SnapshotGuest) => guest.allergyText.trim() !== ''
const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
const needsOf = (guest: SnapshotGuest) =>
  dietaryTags.filter((tag) => guest.dietaryTags.includes(tag)).map((tag) => dietaryNeedLabels[tag])

/** Each guest the kitchen must look after, in the order that tables are served. */
export function guestsWithNeeds(snapshot: Snapshot) {
  const tables = new Map(snapshot.tables.map((table) => [table.id, table.label]))
  return coming(snapshot)
    .filter((guest) => guest.dietaryTags.length > 0 || hasAllergy(guest))
    .map((guest) => ({
      id: guest.id,
      name: guest.name,
      ageGroup: guest.ageGroup,
      table: (guest.seat && tables.get(guest.seat.tableId)) ?? '',
      seat: guest.seat?.seatNumber ?? 0,
      dishes: snapshot.courses.flatMap(({ id, dishes }) =>
        dishes.filter((dish) => dish.id === guest.meals[id]).map((dish) => dish.name),
      ),
      needs: needsOf(guest),
      /** Word for word. */
      allergyText: guest.allergyText,
    }))
    .sort((a, b) => byName(a.table, b.table) || a.seat - b.seat)
}

/** The tables to put out, and how many people sit at each. */
export function tablesToSet(snapshot: Snapshot) {
  const attending = coming(snapshot)
  const tables = snapshot.tables
    .flatMap((table) => {
      const type = snapshot.rules.tableTypes.find(({ id }) => id === table.tableTypeId)
      const seated = countPeople(attending.filter((guest) => guest.seat?.tableId === table.id))
      return type ? [{ ...table, type, seated }] : []
    })
    .sort((a, b) => byName(a.label, b.label))
  const types = snapshot.rules.tableTypes
    .map((type) => ({ ...type, needed: tables.filter((table) => table.type.id === type.id).length }))
    .filter(({ needed }) => needed > 0)
    .sort((a, b) => byName(a.name, b.name))
  return { tables, types }
}

/** The largest usual scale, such as 1:100, at which a room fits on the paper. */
export function printScale(room: { widthMm: number; lengthMm: number }, paper: { widthMm: number; lengthMm: number }) {
  const needed = Math.max(room.widthMm / paper.widthMm, room.lengthMm / paper.lengthMm)
  return [10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000].find((scale) => scale >= needed) ?? 2000
}

export interface Change {
  about: string
  what: string
  /** Empty means none. */
  before: string
  after: string
}

/** One detail in both versions. It counts as changed only if its key and its words differ. */
type Detail = [what: string, key: string, text: string]
function changedDetails(about: string, before: Detail[], after: Detail[]): Change[] {
  const names = [...new Set([...after, ...before].map(([what]) => what))]
  return names.flatMap((what) => {
    const [, oldKey, oldText] = before.find((detail) => detail[0] === what) ?? ['', '', '']
    const [, newKey, newText] = after.find((detail) => detail[0] === what) ?? ['', '', '']
    return oldKey === newKey || oldText === newText ? [] : [{ about, what, before: oldText, after: newText }]
  })
}

const text = (what: string, value: string): Detail => [what, value, value]
const size = (item: { widthMm: number; lengthMm: number }) =>
  `${mmToMetres(item.widthMm)} m by ${mmToMetres(item.lengthMm)} m`

function guestDetails(snapshot: Snapshot, guest: SnapshotGuest | undefined): Detail[] {
  if (guest?.rsvp !== 'attending') return []
  const table = snapshot.tables.find(({ id }) => id === guest.seat?.tableId)
  return [
    text('Name', guest.name),
    text('Invited to', invitedToLabels[guest.invitedTo]),
    text('Age', guest.ageGroup === 'child' ? 'Child' : 'Adult'),
    ...snapshot.courses.map(({ id, name, dishes }): Detail => {
      const dish = dishes.find((each) => each.id === guest.meals[id])
      return [name, dish?.id ?? '', dish?.name ?? '']
    }),
    text('Dietary needs', needsOf(guest).join(', ')),
    text('Allergies', guest.allergyText),
    guest.seat
      ? ['Seat', `${guest.seat.tableId} ${guest.seat.seatNumber}`, `${table?.label ?? ''}, seat ${guest.seat.seatNumber}`]
      : text('Seat', ''),
  ]
}

function tableDetails(snapshot: Snapshot, id: string): Detail[] {
  const table = snapshot.tables.find((each) => each.id === id)
  if (!table) return []
  const type = snapshot.rules.tableTypes.find((each) => each.id === table.tableTypeId)
  return [
    text('Name', table.label),
    ['Kind', table.tableTypeId, type?.name ?? ''],
    text('Middle', `${mmToMetres(table.xMm)} m from the left, ${mmToMetres(table.yMm)} m from the top`),
    text('Turned', `${table.rotationDegrees}°`),
  ]
}

function roomDetails({ coupleNames, weddingDate, roomName, rules: { room } }: Snapshot): Detail[] {
  return [
    text('Couple', coupleNames),
    text('Date', formatPlainDate(weddingDate)),
    text('Room', roomName ?? ''),
    text('Room size', room ? size(room) : ''),
    text(
      'Fixed objects',
      (room?.obstacles ?? [])
        .map((item) => `${item.label}: ${size(item)}, ${mmToMetres(item.xMm)} m from the left, ${mmToMetres(item.yMm)} m from the top`)
        .sort(byName)
        .join('; '),
    ),
  ]
}

function countDetails(snapshot: Snapshot, withCeremony: boolean): Detail[] {
  const { coming: people, ceremony, courses, needs, allergies } = finalNumbers(snapshot)
  const count = (what: string, value: number): Detail => text(what, String(value))
  return [
    count('Adults', people.adults),
    count('Children', people.children),
    ...(withCeremony ? [count('At the ceremony', ceremony.total)] : []),
    ...courses.flatMap((course) => course.dishes.map((dish) => count(`${course.name}: ${dish.name}`, dish.total))),
    ...needs.map((need) => count(need.label, need.total)),
    count('Guests with allergies', allergies.total),
  ]
}

/** What the venue has to do differently, from one submitted version to a later one. */
export function versionChanges(before: Snapshot, after: Snapshot): { numbers: Change[]; guests: Change[]; setup: Change[] } {
  // A dish nobody chose is the same to the kitchen as one that isn't there.
  const withCeremony = hasParts(before) || hasParts(after)
  const numbers = changedDetails('Numbers', countDetails(before, withCeremony), countDetails(after, withCeremony))
    .map((change) => ({ ...change, before: change.before || '0', after: change.after || '0' }))
    .filter((change) => change.before !== change.after)

  const [oldGuests, newGuests] = [before, after].map((snapshot) => new Map(snapshot.guests.map((guest) => [guest.id, guest]))) as [
    Map<string, SnapshotGuest>,
    Map<string, SnapshotGuest>,
  ]
  const reply = (guest: SnapshotGuest | undefined) =>
    guest?.rsvp === 'attending' ? 'Coming' : guest ? 'Not coming' : 'Not on the list'
  const guests = [...new Set([...newGuests.keys(), ...oldGuests.keys()])].flatMap((id) => {
    const [was, is] = [oldGuests.get(id), newGuests.get(id)]
    const wasComing = was?.rsvp === 'attending'
    const isComing = is?.rsvp === 'attending'
    if (!wasComing && !isComing) return []
    const name = (is ?? was)!.name
    const replied = wasComing === isComing ? [] : [{ about: name, what: 'Reply', before: reply(was), after: reply(is) }]
    // Someone who isn't coming any more needs nothing else.
    const details = isComing ? changedDetails(name, guestDetails(before, was), guestDetails(after, is)) : []
    // Someone new is invited to both, unless it says otherwise.
    const expected = (change: Change) => change.what === 'Name' || (change.what === 'Invited to' && is?.invitedTo === 'both')
    return [...replied, ...details.filter((change) => wasComing || !expected(change))]
  })

  const label = (id: string) => [after, before].flatMap(({ tables }) => tables.filter((table) => table.id === id))[0]!.label
  const tableIds = [...new Set([...after.tables, ...before.tables].map(({ id }) => id))].sort((a, b) => byName(label(a), label(b)))
  const setup = [
    ...changedDetails('Wedding', roomDetails(before), roomDetails(after)),
    ...tableIds.flatMap((id): Change[] => {
      const [was, is] = [tableDetails(before, id), tableDetails(after, id)]
      if (is.length === 0) return [{ about: label(id), what: 'Table', before: 'In the plan', after: 'Removed' }]
      if (was.length === 0) return [{ about: label(id), what: 'Table', before: '', after: 'Added' }]
      return changedDetails(label(id), was, is)
    }),
    // The venue may have changed a kind of table that both plans use.
    ...tablesToSet(after).types.flatMap((type) => {
      const was = before.rules.tableTypes.find(({ id }) => id === type.id)
      const describe = (each: typeof type | NonNullable<typeof was>) => [
        text('Size', size(each)),
        text('Seats', String(each.seats)),
      ]
      return was ? changedDetails(type.name, describe(was), describe(type)) : []
    }),
  ]
  return { numbers, guests, setup }
}
