import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cache } from 'react'
import { answersSchema, dateInZone, guestLinkWorks, replyState } from '@repo/core'
import { setting } from './settings'
import { adminClient } from './supabase'

function sign(payload: Buffer | string, purpose: 'guest-link' | 'rate-limit') {
  const secret = setting('GUEST_LINK_SECRET')
  if (secret.length < 32) throw new Error('GUEST_LINK_SECRET is too short')
  return createHmac('sha256', secret).update(`${purpose}:`).update(payload).digest()
}

/** The same household and version always give the same link, so it can be shared again. */
export function guestLinkPath(householdId: string, version: number): string {
  const payload = Buffer.alloc(20)
  payload.write(householdId.replaceAll('-', ''), 'hex')
  payload.writeUInt32BE(version, 16)
  return `/i/${Buffer.concat([payload, sign(payload, 'guest-link')]).toString('base64url')}`
}

/** What a link points to, or null if anything about it was altered. */
function readToken(token: string) {
  if (!/^[A-Za-z0-9_-]{70}$/.test(token)) return null
  const bytes = Buffer.from(token, 'base64url')
  // The last character has spare bits, so different text can hold the same bytes.
  if (bytes.length !== 52 || bytes.toString('base64url') !== token) return null
  const payload = bytes.subarray(0, 20)
  if (!timingSafeEqual(bytes.subarray(20), sign(payload, 'guest-link'))) return null
  const id = payload.toString('hex', 0, 16).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
  return { householdId: id, linkVersion: payload.readUInt32BE(16) }
}

/** Everything a guest link opens, or null if it doesn't work. Never changes anything. */
export const findGuestInvitation = cache(async (token: string) => {
  const link = readToken(token)
  if (!link) return null

  const { data: household, error } = await adminClient()
    .from('households')
    .select(
      `id, version, link_version, last_replied_at,
       guests (id, name, rsvp, dietary_tags, allergy_text, guest_meal_choices (course_id, item_id)),
       weddings (id, couple_names, wedding_date, status, rsvp_deadline, menu_id,
         venues (name, time_zone, venue_branding (*)), wedding_menu_items (item_id))`,
    )
    .eq('id', link.householdId)
    .eq('link_version', link.linkVersion)
    .order('position', { referencedTable: 'guests' })
    .order('id', { referencedTable: 'guests' })
    .maybeSingle()
  if (error) throw new Error(`Could not read a guest invitation: ${error.code}`)
  if (!household) return null

  const { weddings: wedding, guests } = household
  const { venues: venue } = wedding
  const brand = venue.venue_branding
  if (!brand) throw new Error('The venue has no branding')
  const timing = {
    status: wedding.status,
    date: wedding.wedding_date,
    timeZone: venue.time_zone,
    rsvpDeadline: wedding.rsvp_deadline,
  }
  const now = new Date()
  if (!guestLinkWorks(timing, now)) return null

  return {
    ...link,
    version: household.version,
    hasReplied: household.last_replied_at !== null,
    coupleNames: wedding.couple_names,
    date: wedding.wedding_date,
    replyBy: wedding.rsvp_deadline && dateInZone(wedding.rsvp_deadline, venue.time_zone),
    state: replyState(timing, now),
    guests: guests.map((guest) => ({
      id: guest.id,
      name: guest.name,
      ...answersSchema.parse({
        rsvp: guest.rsvp,
        meals: Object.fromEntries(guest.guest_meal_choices.map((choice) => [choice.course_id, choice.item_id])),
        dietaryTags: guest.dietary_tags,
        allergyText: guest.allergy_text,
      }),
    })),
    courses: await offeredCourses(wedding.menu_id, new Set(wedding.wedding_menu_items.map((row) => row.item_id))),
    brand: {
      name: venue.name,
      primaryColour: brand.primary_colour,
      accentColour: brand.accent_colour,
      font: brand.font,
      welcomeText: brand.welcome_text,
      logoPath: brand.logo_path,
      coverPath: brand.cover_photo_path,
    },
  }
})
export type GuestInvitation = NonNullable<Awaited<ReturnType<typeof findGuestInvitation>>>

async function offeredCourses(menuId: string | null, offered: Set<string>) {
  if (!menuId) return []
  const { data, error } = await adminClient()
    .from('menu_courses')
    .select('id, name, menu_items (id, name, description, dietary_tags)')
    .eq('menu_id', menuId)
    .order('position')
    .order('position', { referencedTable: 'menu_items' })
  if (error) throw new Error(`Could not read a menu: ${error.code}`)
  return data
    .map(({ id, name, menu_items }) => ({
      id,
      name,
      dishes: menu_items
        .filter((item) => offered.has(item.id))
        .map((item) => ({ id: item.id, name: item.name, description: item.description, tags: item.dietary_tags })),
    }))
    .filter((course) => course.dishes.length > 0)
}

/**
 * False when someone has made too many requests. If the count itself fails,
 * people are let through, because links are safe without it.
 */
export async function allowRequest(action: 'open' | 'reply', who: string, limitPerMinute: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc('allow_request', {
    p_key: `${action}:${sign(who, 'rate-limit').toString('base64url')}`,
    p_limit: limitPerMinute,
    p_seconds: 60,
  })
  if (error) console.error(`Could not count requests: ${error.code}`)
  return data ?? true
}

/** The host in front of the app puts the visitor's address first. */
export const addressOf = (headers: Headers) => headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
