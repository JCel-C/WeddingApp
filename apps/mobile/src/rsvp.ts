import type { AgeGroup, InvitedTo, Rsvp } from '@repo/core'

export const rsvpLabels: Record<Rsvp, string> = {
  pending: 'No reply',
  attending: 'Coming',
  declined: 'Not coming',
}
/** Part of the day, for one line of the programme. */
export const partLabels: Record<InvitedTo, string> = { both: 'Both', ceremony: 'Ceremony', reception: 'Reception' }
export const ageLabels: Record<AgeGroup, string> = { adult: 'Adult', child: 'Child' }
