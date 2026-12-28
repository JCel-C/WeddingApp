import { brandTokens } from '@repo/brand'
import { ageGroupSchema, rsvpSchema } from '@repo/core'
import { read } from './requests'
import { databaseUrl, supabase } from './supabase'

/** The weddings this person is marrying at. Venue staff have none here. */
export async function readMyWeddings(userId: string) {
  const rows = await read(
    supabase
      .from('wedding_members')
      .select('weddings (id, couple_names, wedding_date, status, menu_id, venues (name, venue_branding (*)))')
      .eq('user_id', userId),
  )
  return rows
    .map(({ weddings: wedding }) => {
      const brand = wedding.venues.venue_branding
      if (!brand) throw new Error('The venue has no branding')
      const picture = (path: string | null) =>
        path && `${databaseUrl}/storage/v1/object/public/venue-assets/${path}`
      return {
        id: wedding.id,
        coupleNames: wedding.couple_names,
        date: wedding.wedding_date,
        finalised: wedding.status === 'finalised',
        menuId: wedding.menu_id,
        venueName: wedding.venues.name,
        welcomeText: brand.welcome_text,
        logo: picture(brand.logo_path),
        cover: picture(brand.cover_photo_path),
        tokens: brandTokens({
          primaryColour: brand.primary_colour,
          accentColour: brand.accent_colour,
          font: brand.font,
        }),
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}
export type Wedding = Awaited<ReturnType<typeof readMyWeddings>>[number]

/** The venue's menu for this wedding, in order, and which dishes guests can choose. */
export async function readMenu({ id, menuId }: Pick<Wedding, 'id' | 'menuId'>) {
  if (!menuId) return { courses: [], offered: [] }
  const [courses, offered] = await Promise.all([
    read(
      supabase
        .from('menu_courses')
        .select('id, name, menu_items (id, name, description, dietary_tags, position)')
        .eq('menu_id', menuId)
        .order('position')
        .order('position', { referencedTable: 'menu_items' }),
    ),
    read(supabase.from('wedding_menu_items').select('item_id').eq('wedding_id', id)),
  ])
  return { courses, offered: offered.map((row) => row.item_id) }
}

const guestFields = 'id, name, age_group, rsvp'

function toGuest(row: { id: string; name: string; age_group: string; rsvp: string }) {
  return {
    id: row.id,
    name: row.name,
    ageGroup: ageGroupSchema.parse(row.age_group),
    rsvp: rsvpSchema.parse(row.rsvp),
  }
}

export async function readHouseholds(weddingId: string) {
  const rows = await read(
    supabase
      .from('households')
      .select(`id, display_name, guests (${guestFields})`)
      .eq('wedding_id', weddingId)
      .order('display_name')
      .order('id')
      .order('position', { referencedTable: 'guests' })
      .order('id', { referencedTable: 'guests' }),
  )
  return rows.map((row) => ({ id: row.id, name: row.display_name, guests: row.guests.map(toGuest) }))
}
export type HouseholdRow = Awaited<ReturnType<typeof readHouseholds>>[number]

/** null if it was removed, perhaps by the other partner. */
export async function readHousehold(weddingId: string, id: string) {
  const [row] = await read(
    supabase
      .from('households')
      .select(`id, display_name, version, guests (${guestFields})`)
      .eq('wedding_id', weddingId)
      .eq('id', id)
      .order('position', { referencedTable: 'guests' })
      .order('id', { referencedTable: 'guests' }),
  )
  return row ? { id: row.id, name: row.display_name, version: row.version, guests: row.guests.map(toGuest) } : null
}

/** What the home screen counts. Leaves out names and dietary answers, which it doesn't show. */
export async function readProgress(wedding: Pick<Wedding, 'id' | 'menuId'>) {
  const [menu, households] = await Promise.all([
    readMenu(wedding),
    // Read through households, because one read returns at most 1,000 rows.
    read(
      supabase
        .from('households')
        .select('guests (rsvp, guest_meal_choices (course_id))')
        .eq('wedding_id', wedding.id),
    ),
  ])
  return {
    courses: menu.courses.map((course) => ({
      id: course.id,
      name: course.name,
      itemIds: course.menu_items.map((item) => item.id),
    })),
    offeredItemIds: menu.offered,
    guests: households.flatMap((household) =>
      household.guests.map((guest) => ({
        rsvp: rsvpSchema.parse(guest.rsvp),
        chosenCourseIds: guest.guest_meal_choices.map((choice) => choice.course_id),
      })),
    ),
  }
}
