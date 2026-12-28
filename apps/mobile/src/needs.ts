import { dietaryNeedLabels, type DietaryTag } from '@repo/core'

/** What the kitchen has to know. Allergies are shown exactly as they were written. */
export function needs(guest: { dishes: string[]; dietaryTags: DietaryTag[]; allergyText: string }): string[] {
  return [
    guest.dishes.join(' · '),
    guest.dietaryTags.map((tag) => dietaryNeedLabels[tag]).join(' · '),
    guest.allergyText.trim() && `Allergies: ${guest.allergyText}`,
  ].filter((line) => line !== '')
}
