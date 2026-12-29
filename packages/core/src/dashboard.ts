import { costsOverview } from './costs'
import { daysUntil } from './dates'
import { suppliesOverview, type SupplyCounts } from './supplies'

/** From this many days before a wedding, missing final numbers need attention. */
export const finalNumbersDays = 14

interface WeddingRow {
  id: string
  coupleNames: string
  date: string
  finalised: boolean
  hasRoom: boolean
  hasMenu: boolean
  /** Someone has joined, or has an open invitation. */
  coupleInvited: boolean
  costs: Parameters<typeof costsOverview>[0]
  supplies: Parameters<typeof suppliesOverview>[0]
  counts: SupplyCounts
}

export type Attention =
  | { kind: 'late-costs'; amount: number }
  | { kind: 'late-supplies'; count: number }
  | { kind: 'short-supplies'; count: number }
  | { kind: 'no-supplies' }
  | { kind: 'final-numbers'; days: number }
  | { kind: 'no-couple' }
  | { kind: 'no-room' }
  | { kind: 'no-menu' }

/**
 * What a venue needs to know first. `today` is the plain date at the venue.
 * `usualSupplies` says whether the venue has a usual list that a wedding could start from.
 */
export function venueDashboard(rows: WeddingRow[], today: string, usualSupplies: boolean) {
  const weddings = rows
    .map((row) => {
      const { owed, late } = costsOverview(row.costs, today)
      const days = daysUntil(row.date, today)
      const attention: Attention[] = []
      if (late > 0) attention.push({ kind: 'late-costs', amount: late })
      // Most supplies are ordered after the final numbers are in, so those don't end this.
      if (days >= 0) {
        const supplies = suppliesOverview(row.supplies, row.counts, row.date, today)
        if (supplies.late > 0) attention.push({ kind: 'late-supplies', count: supplies.late })
        if (supplies.short > 0) attention.push({ kind: 'short-supplies', count: supplies.short })
        if (usualSupplies && row.supplies.length === 0) attention.push({ kind: 'no-supplies' })
      }
      // Once the numbers are in, or the day has passed, there is nothing left to set up.
      if (days >= 0 && !row.finalised) {
        if (days <= finalNumbersDays) attention.push({ kind: 'final-numbers', days })
        if (!row.coupleInvited) attention.push({ kind: 'no-couple' })
        if (!row.hasRoom) attention.push({ kind: 'no-room' })
        if (!row.hasMenu) attention.push({ kind: 'no-menu' })
      }
      return { id: row.id, coupleNames: row.coupleNames, date: row.date, finalised: row.finalised, days, owed, late, attention }
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.coupleNames.localeCompare(b.coupleNames))
  const upcoming = weddings.filter((wedding) => wedding.days >= 0)
  const add = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0)
  return {
    upcoming,
    finalised: upcoming.filter((wedding) => wedding.finalised).length,
    /** Past weddings count too, because money can still be owed. */
    owed: add(weddings.map((wedding) => wedding.owed)),
    late: add(weddings.map((wedding) => wedding.late)),
    /** The soonest first. */
    attention: weddings.filter((wedding) => wedding.attention.length > 0),
  }
}

interface AvailabilityInput {
  rooms: { id: string; name: string; maxSeatedGuests: number }[]
  tableTypes: { id: string; name: string; seats: number; quantityOwned: number }[]
  /** The weddings on one date. `tables` has the kind of each table the couple has placed. */
  weddings: { coupleNames: string; roomId: string | null; tables: string[] }[]
}

/** Which rooms and tables no wedding uses on one date. */
export function venueAvailability({ rooms, tableTypes, weddings }: AvailabilityInput) {
  const tables = tableTypes.map((type) => {
    const used = weddings.flatMap((wedding) => wedding.tables).filter((id) => id === type.id).length
    return {
      ...type,
      used,
      free: Math.max(type.quantityOwned - used, 0),
      /** Two weddings together can plan more than the venue owns. */
      short: Math.max(used - type.quantityOwned, 0),
    }
  })
  const add = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0)
  const roomsUsed = rooms.map((room) => ({
    ...room,
    usedBy: weddings.filter((wedding) => wedding.roomId === room.id).map((wedding) => wedding.coupleNames),
  }))
  return {
    rooms: roomsUsed,
    freeRooms: roomsUsed.filter((room) => room.usedBy.length === 0).length,
    tables,
    freeTables: add(tables.map((type) => type.free)),
    ownedTables: add(tables.map((type) => type.quantityOwned)),
    freeSeats: add(tables.map((type) => type.free * type.seats)),
    /** They will still need tables, so fewer are really free. */
    withoutPlan: weddings.filter((wedding) => wedding.tables.length === 0).map((wedding) => wedding.coupleNames),
  }
}
