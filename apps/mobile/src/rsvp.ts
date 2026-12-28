import type { AgeGroup, Rsvp } from '@repo/core'

export const rsvpLabels: Record<Rsvp, string> = {
  pending: 'No reply',
  attending: 'Coming',
  declined: 'Not coming',
}
export const ageLabels: Record<AgeGroup, string> = { adult: 'Adult', child: 'Child' }
