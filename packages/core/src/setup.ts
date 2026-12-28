import { z } from 'zod'

const name = (what: string) =>
  z.string().trim().min(1, `Enter a name for ${what}.`).max(100, `Use a shorter name for ${what}.`)

/** Up to 200 metres. */
const size = (message: string) => z.number({ error: message }).int(message).min(1, message).max(200_000, message)
const position = z
  .number({ error: 'Enter where each obstacle is, in metres.' })
  .int()
  .min(0, 'Positions can’t be negative.')
  .max(200_000)
const count = (message: string, minimum: number) =>
  z.number({ error: message }).int(message).min(minimum, message).max(10_000, message)

export const obstacleSchema = z.object({
  label: name('each obstacle'),
  xMm: position,
  yMm: position,
  widthMm: size('Enter each obstacle’s size in metres.'),
  lengthMm: size('Enter each obstacle’s size in metres.'),
})
export type Obstacle = z.infer<typeof obstacleSchema>

export const roomSchema = z
  .object({
    name: name('the room'),
    widthMm: size('Enter the room’s width in metres.'),
    lengthMm: size('Enter the room’s length in metres.'),
    maxSeatedGuests: count('Enter how many guests can be seated.', 1),
    obstacles: z.array(obstacleSchema).max(100),
  })
  .superRefine((room, context) => {
    for (const { label, xMm, yMm, widthMm, lengthMm } of room.obstacles) {
      if (xMm + widthMm > room.widthMm || yMm + lengthMm > room.lengthMm) {
        context.addIssue({ code: 'custom', path: ['obstacles'], message: `“${label}” doesn’t fit inside the room.` })
      }
    }
  })
export type Room = z.infer<typeof roomSchema>

export const tableTypeSchema = z
  .object({
    name: name('the table'),
    shape: z.enum(['round', 'rectangular']),
    widthMm: size('Enter the table’s size in metres.'),
    lengthMm: size('Enter the table’s size in metres.'),
    seats: count('Enter how many people it seats.', 1),
    quantityOwned: count('Enter how many you own.', 0),
  })
  .refine((table) => table.shape !== 'round' || table.widthMm === table.lengthMm, {
    message: 'A round table has one size, its diameter.',
  })
export type TableType = z.infer<typeof tableTypeSchema>

/**
 * These describe the recipe. They never mean that a dish is safe for someone
 * with an allergy.
 */
export const dietaryTagLabels = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  halal: 'Halal',
  kosher: 'Kosher',
  no_gluten: 'Made without gluten',
  no_dairy: 'Made without dairy',
} as const
export type DietaryTag = keyof typeof dietaryTagLabels
export const dietaryTags = Object.keys(dietaryTagLabels) as [DietaryTag, ...DietaryTag[]]

/** Courses and dishes keep their ID, so couples' and guests' choices stay linked. */
export const menuSchema = z.object({
  name: name('the menu'),
  courses: z
    .array(
      z.object({
        id: z.uuid().optional(),
        name: name('each course'),
        items: z
          .array(
            z.object({
              id: z.uuid().optional(),
              name: name('each dish'),
              description: z.string().trim().max(500, 'Keep each description under 500 characters.'),
              dietaryTags: z.array(z.enum(dietaryTags)),
            }),
          )
          .min(1, 'Add at least one dish to each course.')
          .max(50),
      }),
    )
    .min(1, 'Add at least one course.')
    .max(20),
})
export type Menu = z.infer<typeof menuSchema>

const plainDate = (message: string) => z.iso.date(message)

export const weddingSchema = z
  .object({
    coupleNames: z.string().trim().min(1, 'Enter the couple’s names.').max(200, 'Use shorter names.'),
    weddingDate: plainDate('Enter the wedding date.'),
    roomId: z.uuid().nullable(),
    menuId: z.uuid().nullable(),
    /** The last day guests can reply, in the venue's time zone. */
    rsvpDeadline: plainDate('Enter a valid reply date.').nullable(),
  })
  .refine((wedding) => !wedding.rsvpDeadline || wedding.rsvpDeadline <= wedding.weddingDate, {
    message: 'The last day to reply can’t be after the wedding.',
  })
export type Wedding = z.infer<typeof weddingSchema>

/**
 * How every setup form is saved. `version` is the one that was loaded, and
 * `confirmedGuests` is how many affected guests the person was warned about.
 */
export const saveRequest = <T extends z.ZodType>(data: T) =>
  z.object({
    version: z.number().int().optional(),
    confirmedGuests: z.number().int().min(0).optional(),
    data,
  })
