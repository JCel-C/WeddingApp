import { brandTokens } from '@repo/brand'
import { ageGroupSchema, answersSchema, costColumns, costsOverview, dateInZone, invitationColumns, invitedToSchema, layoutProblems, planColumns, tableTypeColumns, toInvitationCard, toPlan, toVenueDetails, weddingAddress, type Readiness } from '@repo/core'
import { callApi, OfflineError, read } from './requests'
import { databaseUrl, supabase } from './supabase'

/** The weddings this person is marrying at. Venue staff have none here. */
export async function readMyWeddings(userId: string) {
  const rows = await read(
    supabase
      .from('wedding_members')
      .select('weddings (id, couple_names, wedding_date, status, menu_id, venue_id, venues (name, time_zone, venue_branding (*)))')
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
        venueId: wedding.venue_id,
        venueName: wedding.venues.name,
        timeZone: wedding.venues.time_zone,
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

const guestFields =
  'id, name, age_group, rsvp, dietary_tags, allergy_text, guest_meal_choices (course_id, item_id)'

interface GuestRow {
  id: string
  name: string
  age_group: string
  rsvp: string
  dietary_tags: string[]
  allergy_text: string
  guest_meal_choices: { course_id: string; item_id: string }[]
}

function toGuest(row: GuestRow) {
  return {
    id: row.id,
    name: row.name,
    ageGroup: ageGroupSchema.parse(row.age_group),
    ...answersSchema.parse({
      rsvp: row.rsvp,
      meals: Object.fromEntries(row.guest_meal_choices.map((choice) => [choice.course_id, choice.item_id])),
      dietaryTags: row.dietary_tags,
      allergyText: row.allergy_text,
    }),
  }
}

export async function readHouseholds(weddingId: string) {
  const rows = await read(
    supabase
      .from('households')
      .select(`id, display_name, invited_to, guests (${guestFields})`)
      .eq('wedding_id', weddingId)
      .order('display_name')
      .order('id')
      .order('position', { referencedTable: 'guests' })
      .order('id', { referencedTable: 'guests' }),
  )
  return rows.map((row) => {
    const invitedTo = invitedToSchema.parse(row.invited_to)
    return { id: row.id, name: row.display_name, invitedTo, guests: row.guests.map((guest) => ({ ...toGuest(guest), invitedTo })) }
  })
}

/** null if it was removed, perhaps by the other partner. */
export async function readHousehold(weddingId: string, id: string) {
  const [row] = await read(
    supabase
      .from('households')
      .select(`id, display_name, invited_to, version, last_replied_at, guests (${guestFields})`)
      .eq('wedding_id', weddingId)
      .eq('id', id)
      .order('position', { referencedTable: 'guests' })
      .order('id', { referencedTable: 'guests' }),
  )
  if (!row) return null
  return {
    id: row.id,
    name: row.display_name,
    invitedTo: invitedToSchema.parse(row.invited_to),
    version: row.version,
    repliedAt: row.last_replied_at,
    guests: row.guests.map(toGuest),
  }
}

/** What the home screen counts. Leaves out names and dietary answers, which it doesn't show. */
export async function readProgress(wedding: Pick<Wedding, 'id' | 'menuId' | 'venueId'>) {
  const [menu, plan, households] = await Promise.all([
    readMenu(wedding),
    readPlan(wedding),
    // Read through households, because one read returns at most 1,000 rows.
    read(
      supabase
        .from('households')
        .select('invited_to, guests (rsvp, guest_meal_choices (course_id))')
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
    plan: {
      hasRoom: plan.rules.room !== null,
      tables: plan.tables.length,
      seated: plan.tables.reduce((sum, table) => sum + table.seats.length, 0),
      problems: layoutProblems(plan.rules, plan.tables).length,
    },
    guests: households.flatMap((household) =>
      household.guests.map((guest) => ({
        rsvp: answersSchema.shape.rsvp.parse(guest.rsvp),
        invitedTo: invitedToSchema.parse(household.invited_to),
        chosenCourseIds: guest.guest_meal_choices.map((choice) => choice.course_id),
      })),
    ),
  }
}

export type Menu = Awaited<ReturnType<typeof readMenu>>

/** The courses guests can choose from, with only the dishes on offer. */
export function offeredCourses({ courses, offered }: Menu) {
  return courses
    .map(({ id, name, menu_items }) => ({ id, name, dishes: menu_items.filter((dish) => offered.includes(dish.id)) }))
    .filter((course) => course.dishes.length > 0)
}

/** The room, the venue's tables, where the couple has placed them, and who sits there. */
export async function readPlan({ id, venueId }: Pick<Wedding, 'id' | 'venueId'>) {
  const [[wedding], types] = await Promise.all([
    // One read, so the version always belongs to these tables.
    read(supabase.from('weddings').select(planColumns).eq('id', id)),
    read(supabase.from('table_types').select(tableTypeColumns).eq('venue_id', venueId)),
  ])
  if (!wedding) throw new Error('The wedding was not found')
  return toPlan(wedding, types)
}

/** Every household, with each guest's dishes by name, in the order they are served. */
export async function readGuests(wedding: Pick<Wedding, 'id' | 'menuId'>) {
  const [households, menu] = await Promise.all([readHouseholds(wedding.id), readMenu(wedding)])
  const dishes = menu.courses.flatMap((course) => course.menu_items.map((dish) => ({ course: course.id, ...dish })))
  return households.map((household) => ({
    ...household,
    guests: household.guests.map((guest) => ({
      ...guest,
      dishes: dishes.filter((dish) => guest.meals[dish.course] === dish.id).map((dish) => dish.name),
    })),
  }))
}
export type HouseholdWithDishes = Awaited<ReturnType<typeof readGuests>>[number]

/** What the couple wrote for their guests, and its version, which is 0 before the first save. */
export async function readInvitation({ id, venueId }: Pick<Wedding, 'id' | 'venueId'>) {
  const [[row], venue] = await Promise.all([
    read(supabase.from('invitation_cards').select(invitationColumns).eq('wedding_id', id)),
    readVenueDetails(venueId),
  ])
  const card = toInvitationCard(row ?? null)
  return { version: row?.version ?? 0, card, venueAddress: venue.address, hasAddress: weddingAddress(card, venue) !== '' }
}

/** What the venue published about itself. */
export async function readVenueDetails(venueId: string) {
  const [row] = await read(supabase.from('venue_details').select('details').eq('venue_id', venueId))
  return toVenueDetails(row?.details)
}

/** What the couple owes, with every payment the venue recorded. */
export async function readCosts({ id, timeZone }: Pick<Wedding, 'id' | 'timeZone'>) {
  const rows = await read(supabase.from('wedding_costs').select(costColumns).eq('wedding_id', id))
  return costsOverview(rows, dateInZone(new Date(), timeZone))
}

/** Whether the final numbers can go to the venue. The server decides, with the same check it uses on submitting. */
export async function readReadiness(weddingId: string) {
  const result = await callApi('GET', `/weddings/${weddingId}/final`)
  if (result.ok) return result.data as unknown as Readiness
  throw result.offline ? new OfflineError() : new Error(result.message)
}
