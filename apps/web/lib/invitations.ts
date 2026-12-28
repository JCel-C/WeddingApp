import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { invitationLifetimeDays, invitationTokenSchema, isInvitationUsable, productName, type VenueRole } from '@repo/core'
import { sendEmail } from './email'
import { setting } from './settings'
import { adminClient } from './supabase'

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

interface NewInvitation {
  venueId: string
  venueName: string
  email: string
  actorId: string | null
  /** Exactly one of these. */
  role?: VenueRole
  weddingId?: string
}

/** Saves an invitation and emails its link. Check the actor's role first. */
export async function invite({ venueId, venueName, email, actorId, role, weddingId }: NewInvitation) {
  const token = randomBytes(32).toString('base64url')
  const { data: id, error } = await adminClient().rpc('create_invitation', {
    p_venue_id: venueId,
    p_wedding_id: (weddingId ?? null) as string,
    p_role: (role ?? null) as string,
    p_email: email,
    p_token_hash: hash(token),
    p_expires_at: new Date(Date.now() + invitationLifetimeDays * 24 * 60 * 60 * 1000).toISOString(),
    p_actor_id: actorId as string,
  })
  if (error) throw new Error(`Could not save the invitation: ${error.message}`)

  const purpose = weddingId ? 'plan your wedding' : 'join its team'
  await sendEmail({
    to: email,
    subject: `${venueName} has invited you to ${productName}`,
    text: [
      `${venueName} has invited you to ${purpose} on ${productName}.`,
      '',
      `Accept the invitation: ${setting('APP_URL')}/invite/${token}`,
      '',
      `The link works once and expires in ${invitationLifetimeDays} days.`,
      "If you weren't expecting this, you can ignore it.",
    ].join('\n'),
  })
  return id
}

/** Looks up a usable invitation. Never changes anything. */
export async function findInvitation(token: string) {
  if (!invitationTokenSchema.safeParse(token).success) return null
  const { data, error } = await adminClient()
    .from('invitations')
    .select('kind, email, expires_at, accepted_at, revoked_at, venues (name, venue_branding (*))')
    .eq('token_hash', hash(token))
    .maybeSingle()
  if (error) throw new Error(`Could not read the invitation: ${error.message}`)
  if (!data) return null

  const usable = isInvitationUsable(
    {
      expiresAt: new Date(data.expires_at),
      acceptedAt: data.accepted_at ? new Date(data.accepted_at) : null,
      revokedAt: data.revoked_at ? new Date(data.revoked_at) : null,
    },
    new Date(),
  )
  if (!usable) return null

  const brand = data.venues.venue_branding
  if (!brand) throw new Error('The venue has no branding')
  return {
    kind: data.kind as 'venue' | 'couple',
    email: data.email,
    brand: {
      name: data.venues.name,
      primaryColour: brand.primary_colour,
      accentColour: brand.accent_colour,
      font: brand.font,
      welcomeText: brand.welcome_text,
      logoPath: brand.logo_path,
      coverPath: brand.cover_photo_path,
    },
  }
}

/** False if the invitation can't be used. The database decides, in one step. */
export async function acceptInvitation(token: string, userId: string): Promise<boolean> {
  const { data, error } = await adminClient().rpc('accept_invitation', {
    p_token_hash: hash(token),
    p_user_id: userId,
  })
  if (error) throw new Error(`Could not accept the invitation: ${error.message}`)
  return data
}
