import { z } from 'zod'

const text = (most: number, what: string) => z.string().trim().max(most, `Keep ${what} under ${most} characters.`)
const optional = <T extends z.ZodType<string>>(schema: T) => z.union([z.literal(''), schema])

/** What a venue tells its couples and their guests. All of it is optional. */
export const venueDetailsSchema = z.object({
  about: text(1500, 'the description'),
  address: text(300, 'the address'),
  phone: z
    .string()
    .trim()
    .pipe(
      optional(
        z
          .string()
          .regex(/^\+?[\d\s()-]{5,30}$/, 'Enter a phone number, such as 021 555 0100.')
          .refine((phone) => phone.replace(/\D/g, '').length >= 5, 'Enter a phone number, such as 021 555 0100.'),
      ),
    ),
  email: z.string().trim().pipe(optional(z.email('Enter an email address, such as hello@venue.example.').max(254, 'Use a shorter email address.'))),
  /** Always starts with http, so it can't be another kind of link. */
  website: z
    .string()
    .trim()
    .transform((site) => (site === '' || /^[a-z][a-z\d+.-]*:/i.test(site) ? site : `https://${site}`))
    .pipe(
      optional(
        z
          .string()
          .max(200, 'Use a shorter web address.')
          .regex(/^https?:\/\/([a-z\d-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i, 'Enter a web address, such as www.venue.example.'),
      ),
    ),
  parking: text(600, 'the parking and directions'),
  accessibility: text(600, 'the accessibility details'),
  stay: text(1000, 'the places to stay'),
  rules: text(1000, 'the house rules'),
})
export type VenueDetails = z.infer<typeof venueDetailsSchema>

export const saveVenueDetailsSchema = z.object({
  /** The version that was loaded, or 0 when nothing was saved yet. */
  version: z.number().int().min(0),
  data: venueDetailsSchema,
})
export const publishVenueDetailsSchema = z.object({ version: z.number().int().min(1) })

const names = Object.keys(venueDetailsSchema.shape) as (keyof VenueDetails)[]

/** Reads what was saved. A part that is missing or can't be shown safely is left empty. */
export function toVenueDetails(saved: unknown): VenueDetails {
  const values = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>
  return Object.fromEntries(
    names.map((name) => {
      const parsed = venueDetailsSchema.shape[name].safeParse(values[name])
      return [name, parsed.success ? parsed.data : '']
    }),
  ) as VenueDetails
}

export const hasVenueDetails = (details: VenueDetails) => names.some((name) => details[name] !== '')
export const sameVenueDetails = (a: VenueDetails, b: VenueDetails) => names.every((name) => a[name] === b[name])

/** The longer parts that were filled in, in the order that people read them. */
export function venueParts(details: VenueDetails) {
  return ([
    { name: 'parking', title: 'Parking and directions', text: details.parking },
    { name: 'accessibility', title: 'Accessibility', text: details.accessibility },
    { name: 'stay', title: 'Places to stay', text: details.stay },
    { name: 'rules', title: 'House rules', text: details.rules },
  ] as const).filter((part) => part.text !== '')
}

/** Ways to reach the venue, with a link that opens the right app. */
export function venueContacts({ phone, email, website }: VenueDetails): { label: string; text: string; href: string }[] {
  return [
    { label: 'Phone', text: phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` },
    { label: 'Email', text: email, href: `mailto:${email}` },
    { label: 'Website', text: website.replace(/^https?:\/\//i, '').replace(/\/$/, ''), href: website },
  ].filter((contact) => contact.text !== '')
}

/** Where guests should go: what the couple wrote, or else the venue's own address. */
export const weddingAddress = (card: { address: string }, venue: { address: string }) => card.address || venue.address
