import { z } from 'zod'
import { dateInZone } from './dates'
import { dietaryTags, type DietaryTag } from './setup'

/** What a guest needs, worded for a person rather than for a dish. */
export const dietaryNeedLabels: Record<DietaryTag, string> = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  halal: 'Halal',
  kosher: 'Kosher',
  no_gluten: 'No gluten',
  no_dairy: 'No dairy',
}

/** What a household is invited to. Everyone in it shares one invitation. */
export const invitedToSchema = z.enum(['both', 'ceremony', 'reception'])
export type InvitedTo = z.infer<typeof invitedToSchema>
export const invitedToLabels: Record<InvitedTo, string> = {
  both: 'Ceremony and reception',
  ceremony: 'Ceremony only',
  reception: 'Reception only',
}
/** Only reception guests are fed and seated. */
export const isFed = ({ invitedTo }: { invitedTo: InvitedTo }) => invitedTo !== 'ceremony'

/** One guest's answers. Only someone who is coming keeps anything but the reply. */
export const answersSchema = z.object({
  rsvp: z.enum(['pending', 'attending', 'declined']),
  /** The chosen dish for each course: course ID to dish ID. */
  meals: z.record(z.uuid(), z.uuid()),
  dietaryTags: z.array(z.enum(dietaryTags)),
  // Kept exactly as typed, spaces included.
  allergyText: z.string().max(500, 'Keep the allergy details under 500 characters.'),
})
export type Answers = z.infer<typeof answersSchema>
export const noAnswers: Answers = { rsvp: 'pending', meals: {}, dietaryTags: [], allergyText: '' }

export const replySchema = z.object({
  token: z.string().max(200),
  version: z.number().int(),
  guests: z.array(answersSchema.extend({ id: z.uuid() })).min(1).max(30),
})
export type Reply = z.infer<typeof replySchema>

export interface OfferedCourse {
  id: string
  name: string
  /** Only the dishes the couple offers. */
  dishes: { id: string }[]
}

/** What a household still has to answer, person by person. */
export function replyProblems(
  guests: (Answers & { id: string; name: string })[],
  courses: OfferedCourse[],
): { guestId: string; message: string }[] {
  // Someone can reply for the people they know about, and return for the rest.
  if (guests.every((guest) => guest.rsvp === 'pending')) {
    return guests.slice(0, 1).map(({ id }) => ({ guestId: id, message: 'Choose Yes or No for at least one person.' }))
  }
  return guests
    .filter((guest) => guest.rsvp === 'attending')
    .flatMap((guest) =>
      courses
        .filter(({ id, dishes }) => dishes.length > 0 && !dishes.some((dish) => dish.id === guest.meals[id]))
        .map((course) => ({ guestId: guest.id, message: `${guest.name}: choose a dish for ${course.name}.` })),
    )
}

interface WeddingTiming {
  status: string
  /** A plain date, such as "2027-03-20". */
  date: string
  timeZone: string
  rsvpDeadline: string | null
}

/** Whether guests can still change their reply, and if not, why. */
export function replyState(wedding: WeddingTiming, now: Date): 'open' | 'deadline-passed' | 'finalised' {
  if (wedding.status === 'finalised') return 'finalised'
  const passed = wedding.rsvpDeadline
    ? now > new Date(wedding.rsvpDeadline)
    : dateInZone(now, wedding.timeZone) > wedding.date
  return passed ? 'deadline-passed' : 'open'
}

export const guestLinkDaysAfterWedding = 30

/** Guest links stop working at the end of the 30th day after the wedding, at the venue. */
export function guestLinkWorks({ date, timeZone }: Pick<WeddingTiming, 'date' | 'timeZone'>, now: Date): boolean {
  const last = new Date(`${date}T00:00:00Z`)
  last.setUTCDate(last.getUTCDate() + guestLinkDaysAfterWedding)
  return dateInZone(now, timeZone) <= last.toISOString().slice(0, 10)
}
