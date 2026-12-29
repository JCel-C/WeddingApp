import { z } from 'zod'
import { answersSchema, invitedToSchema, isFed, type InvitedTo } from './replies'

export const rsvpSchema = answersSchema.shape.rsvp
export type Rsvp = z.infer<typeof rsvpSchema>
export const ageGroupSchema = z.enum(['adult', 'child'])
export type AgeGroup = z.infer<typeof ageGroupSchema>

export const maximumGuests = 1000

const personName = z.string().trim().min(1, 'Enter a name for each guest.').max(100, 'Use a shorter name for each guest.')
const householdName = z
  .string()
  .trim()
  .min(1, 'Enter a name for the household.')
  .max(200, 'Use a shorter household name.')

/** Guests keep their ID, so their replies and choices stay linked. */
export const householdSchema = z.object({
  name: householdName,
  /** Left out, it stays as it was, or both for a new household. */
  invitedTo: invitedToSchema.optional(),
  guests: z
    .array(answersSchema.extend({ id: z.uuid().optional(), name: personName, ageGroup: ageGroupSchema }))
    .min(1, 'Add at least one guest.')
    .max(30, 'Use a second household for more than 30 guests.'),
})
export type Household = z.infer<typeof householdSchema>

export const saveHouseholdSchema = z.object({ version: z.number().int().optional(), data: householdSchema })

export const importSchema = z.object({
  households: z
    .array(
      z.object({
        name: householdName,
        invitedTo: invitedToSchema.optional(),
        guests: z.array(z.object({ name: personName, ageGroup: ageGroupSchema })).min(1).max(30),
      }),
    )
    .min(1, 'Add at least one guest.')
    .max(maximumGuests),
})
export type ImportedHousehold = z.infer<typeof importSchema>['households'][number]

export const offerDishSchema = z.object({
  itemId: z.uuid(),
  offered: z.boolean(),
  /** How many affected guests the person was warned about. */
  confirmedGuests: z.number().int().min(0).optional(),
})

/** "Anna", "Anna & Johan", or "Anna, Johan & Mia". */
export function joinNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`
}

/**
 * Reads a pasted guest list. Each line is a household, and its people are
 * separated by commas, tabs, "&" or "and". It never guesses a missing surname.
 */
export function parseGuestList(text: string): ImportedHousehold[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const people = line
      // Bullets and numbering, such as "- ", "• " or "12. ".
      .replace(/^\s*(?:[-*•–]\s+|\d+[.)]\s+)/, '')
      .replace(/(?:\+|\band\b|&|,)?\s*(?:\+\s*1|\bplus[ -]one)\b/gi, ',+1')
      .split(/\t|[,;&]|\band\b/i)
      .map((part) => part.trim().replace(/\s+/g, ' '))
      .filter((part) => part !== '')

    const guests: ImportedHousehold['guests'] = []
    for (const person of people) {
      if (person === '+1') {
        if (guests[0]) guests.push({ name: `Guest of ${guests[0].name}`, ageGroup: 'adult' })
        continue
      }
      const name = person.replace(/\s*\((?:child|kid)\)/i, '').trim()
      if (name) guests.push({ name, ageGroup: name === person ? 'adult' : 'child' })
    }
    return guests.length > 0 ? [{ name: joinNames(guests.map((guest) => guest.name)), guests }] : []
  })
}

/** Names that appear more than once, or are already on the list. */
export function repeatedNames(imported: ImportedHousehold[], existing: string[]): string[] {
  const seen = new Set(existing.map((name) => name.toLowerCase()))
  const repeated = new Set<string>()
  for (const { name } of imported.flatMap((household) => household.guests)) {
    if (seen.has(name.toLowerCase())) repeated.add(name)
    seen.add(name.toLowerCase())
  }
  return [...repeated]
}

/** Ways to narrow the guest list by reply. */
export const replyFilters = ['all', 'pending', 'replied', 'attending', 'declined'] as const
export type ReplyFilter = (typeof replyFilters)[number]

const hasReply = (rsvp: Rsvp, filter: ReplyFilter) =>
  filter === 'all' || (filter === 'replied' ? rsvp !== 'pending' : rsvp === filter)

/** How many guests each filter shows. */
export function countReplies(guests: { rsvp: Rsvp }[]): Record<ReplyFilter, number> {
  const count = (filter: ReplyFilter) => guests.filter((guest) => hasReply(guest.rsvp, filter)).length
  return Object.fromEntries(replyFilters.map((filter) => [filter, count(filter)])) as Record<ReplyFilter, number>
}

/** Households that match the search, each with only the guests who gave that reply. */
export function filterHouseholds<T extends { name: string; guests: { name: string; rsvp: Rsvp }[] }>(
  households: T[],
  filter: ReplyFilter,
  search: string,
): T[] {
  const words = search.trim().toLowerCase()
  return households
    .filter(({ name, guests }) => [name, ...guests.map((guest) => guest.name)].some((text) => text.toLowerCase().includes(words)))
    .map((household) =>
      // The same object when nobody is left out, so the list doesn't redraw it.
      household.guests.every(({ rsvp }) => hasReply(rsvp, filter))
        ? household
        : { ...household, guests: household.guests.filter(({ rsvp }) => hasReply(rsvp, filter)) },
    )
    .filter(({ guests }) => guests.length > 0)
}

export interface ProgressInput {
  courses: { id: string; name: string; itemIds: string[] }[]
  offeredItemIds: string[]
  guests: { rsvp: Rsvp; invitedTo: InvitedTo; chosenCourseIds: string[] }[]
  plan: { hasRoom: boolean; tables: number; seated: number; problems: number }
}

export type ToDo =
  | { kind: 'no-menu' }
  | { kind: 'offer-dishes'; courses: string[] }
  | { kind: 'add-guests' }
  | { kind: 'waiting-for-replies'; guests: number }
  | { kind: 'meals-missing'; guests: number }
  | { kind: 'no-room' }
  | { kind: 'place-tables' }
  | { kind: 'fix-plan' }
  | { kind: 'seats-missing'; guests: number }

/** The replies so far, and what the couple still has to do. */
export function weddingProgress({ courses, offeredItemIds, guests, plan }: ProgressInput) {
  const count = (rsvp: Rsvp) => guests.filter((guest) => guest.rsvp === rsvp).length
  const replies = { attending: count('attending'), declined: count('declined'), pending: count('pending') }

  /** Who needs a meal and a seat. */
  const dining = guests.filter((guest) => guest.rsvp === 'attending' && isFed(guest))

  const offered = new Set(offeredItemIds)
  const [withDishes, without] = [true, false].map((wanted) =>
    courses.filter((course) => course.itemIds.some((id) => offered.has(id)) === wanted),
  ) as [typeof courses, typeof courses]
  // Guests can't be missing a choice for a course that has nothing to choose.
  const mealsMissing = dining.filter((guest) => withDishes.some((course) => !guest.chosenCourseIds.includes(course.id))).length

  const toDo: ToDo[] = []
  if (courses.length === 0) toDo.push({ kind: 'no-menu' })
  if (without.length > 0) toDo.push({ kind: 'offer-dishes', courses: without.map((course) => course.name) })
  if (guests.length === 0) toDo.push({ kind: 'add-guests' })
  if (replies.pending > 0) toDo.push({ kind: 'waiting-for-replies', guests: replies.pending })
  if (mealsMissing > 0) toDo.push({ kind: 'meals-missing', guests: mealsMissing })
  if (!plan.hasRoom) toDo.push({ kind: 'no-room' })
  else if (plan.tables === 0) toDo.push({ kind: 'place-tables' })
  if (plan.problems > 0) toDo.push({ kind: 'fix-plan' })
  const unseated = dining.length - plan.seated
  if (plan.tables > 0 && unseated > 0) toDo.push({ kind: 'seats-missing', guests: unseated })
  return { replies, dining: dining.length, total: guests.length, mealsMissing, toDo }
}
