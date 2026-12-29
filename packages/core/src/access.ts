import { z } from 'zod'

export const venueRoleSchema = z.enum(['admin', 'staff'])
export type VenueRole = z.infer<typeof venueRoleSchema>

export const minimumPasswordLength = 10
export const invitationLifetimeDays = 7

const emailSchema = z.string().trim().toLowerCase().pipe(z.email())

export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1) })

export const createInvitationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('venue'), venueId: z.uuid(), role: venueRoleSchema, email: emailSchema }),
  z.object({ kind: z.literal('couple'), weddingId: z.uuid(), email: emailSchema }),
])
export type CreateInvitation = z.infer<typeof createInvitationSchema>

/** 32 random bytes as base64url. */
export const invitationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

/** Finds the token in a pasted invitation link, or in text around it. */
export function invitationTokenIn(text: string): string | null {
  const token = text.match(/\/invite\/([A-Za-z0-9_-]+)/)?.[1] ?? text.trim()
  return invitationTokenSchema.safeParse(token).success ? token : null
}

/** The password is needed only when the person has no account yet. */
export const acceptInvitationSchema = z.object({
  token: invitationTokenSchema,
  // bcrypt, which stores the password, reads at most 72 bytes.
  password: z.string().min(minimumPasswordLength).max(72).optional(),
})

export const createVenueSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lower-case letters, numbers and single hyphens'),
  timeZone: z.string().min(1),
  adminEmail: emailSchema,
})

/** Deleting a wedding needs the couple's names typed out, so it can't happen by a slip. */
export const deleteWeddingSchema = z.object({ coupleNames: z.string().trim().min(1, 'Type the couple’s names.').max(200) })

/** What each part of the venue console lets you change. */
export type VenueArea = 'weddings' | 'setup' | 'branding' | 'team' | 'data' | 'payments'

/** Staff do everything except branding, managing other staff, cancelling payments, and exporting or deleting a wedding. */
export function canManage(role: VenueRole, area: VenueArea): boolean {
  return role === 'admin' || area === 'weddings' || area === 'setup'
}

/** Admins invite anyone. Staff manage weddings, so they invite couples only. */
export function canInvite(role: VenueRole, kind: CreateInvitation['kind']): boolean {
  return canManage(role, kind === 'couple' ? 'weddings' : 'team')
}

export interface InvitationDates {
  expiresAt: Date
  acceptedAt: Date | null
  revokedAt: Date | null
}

/** The database applies the same rule again when an invitation is accepted. */
export function isInvitationUsable(invitation: InvitationDates, now: Date): boolean {
  return !invitation.acceptedAt && !invitation.revokedAt && invitation.expiresAt > now
}
