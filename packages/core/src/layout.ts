import { z } from 'zod'
import type { Rsvp } from './guests'
import { isFed, type InvitedTo } from './replies'
import type { Obstacle, TableType } from './setup'

/** What a plan has to fit: the wedding's room, and the tables that the venue owns. */
export interface LayoutRules {
  /** null until the venue chooses a room. */
  room: { widthMm: number; lengthMm: number; maxSeatedGuests: number; obstacles: Obstacle[] } | null
  tableTypes: (TableType & { id: string })[]
}

export const layoutTableSchema = z.object({
  /** Missing for a table that hasn't been saved yet. */
  id: z.uuid().optional(),
  tableTypeId: z.uuid(),
  label: z.string().trim().min(1, 'Give every table a name.').max(30, 'Use a shorter table name.'),
  /** The middle of the table, from the left and top walls. */
  xMm: z.number().int().min(0).max(200_000),
  yMm: z.number().int().min(0).max(200_000),
  /** Clockwise, around the middle. */
  rotationDegrees: z.number().int().min(0).max(359),
})
export type LayoutTable = z.infer<typeof layoutTableSchema>

export const saveLayoutSchema = z.object({
  /** The plan's version when it was opened. */
  version: z.number().int(),
  /** How many seated guests the person was told would lose their seat. */
  confirmedGuests: z.number().int().min(0).optional(),
  tables: z.array(layoutTableSchema).max(500),
})

type Placed = Pick<LayoutTable, 'xMm' | 'yMm' | 'rotationDegrees'> &
  Pick<TableType, 'shape' | 'widthMm' | 'lengthMm'>
type Point = { x: number; y: number }

/** Things that only touch are fine. This also absorbs rounding in the sums. */
const touching = 0.01

const directions = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return { across: { x: cos, y: sin }, along: { x: -sin, y: cos } }
}

/** How far a table reaches from its middle, in one direction. */
function reach(table: Placed, axis: Point) {
  if (table.shape === 'round') return table.widthMm / 2
  const { across, along } = directions(table.rotationDegrees)
  const dot = (side: Point) => Math.abs(side.x * axis.x + side.y * axis.y)
  return (table.widthMm * dot(across) + table.lengthMm * dot(along)) / 2
}

/** How far a table reaches from its middle, sideways and lengthways in the room. */
export const tableReach = (table: Omit<Placed, 'xMm' | 'yMm'>) => {
  const placed = { ...table, xMm: 0, yMm: 0 }
  return { xMm: reach(placed, { x: 1, y: 0 }), yMm: reach(placed, { x: 0, y: 1 }) }
}

export function fitsInRoom(table: Placed, room: { widthMm: number; lengthMm: number }) {
  const { xMm, yMm } = tableReach(table)
  return (
    table.xMm - xMm >= -touching &&
    table.yMm - yMm >= -touching &&
    table.xMm + xMm <= room.widthMm + touching &&
    table.yMm + yMm <= room.lengthMm + touching
  )
}

/** The point of a rectangular table that is nearest to another point. */
function nearestPoint(table: Placed, to: Point): Point {
  const { across, along } = directions(table.rotationDegrees)
  const away = { x: to.x - table.xMm, y: to.y - table.yMm }
  const limit = (side: Point, half: number) => Math.max(-half, Math.min(half, away.x * side.x + away.y * side.y))
  const [a, b] = [limit(across, table.widthMm / 2), limit(along, table.lengthMm / 2)]
  return { x: table.xMm + across.x * a + along.x * b, y: table.yMm + across.y * a + along.y * b }
}

export function overlaps(a: Placed, b: Placed): boolean {
  if (a.shape === 'round' && b.shape === 'round') {
    return Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm) < (a.widthMm + b.widthMm) / 2 - touching
  }
  if (a.shape === 'round') return overlaps(b, a)
  if (b.shape === 'round') {
    const nearest = nearestPoint(a, { x: b.xMm, y: b.yMm })
    return Math.hypot(nearest.x - b.xMm, nearest.y - b.yMm) < b.widthMm / 2 - touching
  }
  // Two rectangles are apart if a gap shows when seen along any of their sides.
  const axes = [a, b].flatMap((table) => Object.values(directions(table.rotationDegrees)))
  return axes.every((axis) => {
    const apart = Math.abs((a.xMm - b.xMm) * axis.x + (a.yMm - b.yMm) * axis.y)
    return apart < reach(a, axis) + reach(b, axis) - touching
  })
}

const asPlaced = (obstacle: Obstacle): Placed => ({
  shape: 'rectangular',
  widthMm: obstacle.widthMm,
  lengthMm: obstacle.lengthMm,
  xMm: obstacle.xMm + obstacle.widthMm / 2,
  yMm: obstacle.yMm + obstacle.lengthMm / 2,
  rotationDegrees: 0,
})

export interface LayoutProblem {
  message: string
  /** The places in the list of the tables to point out. Empty if it's about the whole plan. */
  tables: number[]
}

/** Everything that stops a plan from being saved (rules 1 to 3). */
export function layoutProblems({ room, tableTypes }: LayoutRules, tables: LayoutTable[]): LayoutProblem[] {
  if (tables.length === 0) return []
  if (!room) return [{ message: 'Your venue hasn’t chosen your room yet.', tables: [] }]

  const problems: LayoutProblem[] = []
  const types = new Map(tableTypes.map((type) => [type.id, type]))
  const placed = tables.flatMap((table, index) => {
    const type = types.get(table.tableTypeId)
    if (!type) {
      problems.push({ message: `Your venue no longer has the kind of table used for ${table.label}.`, tables: [index] })
      return []
    }
    const { shape, widthMm, lengthMm, seats } = type
    return [{ ...table, label: table.label.trim(), shape, widthMm, lengthMm, seats, index }]
  })

  placed.forEach((table, order) => {
    const about = (message: string, ...others: number[]) =>
      problems.push({ message, tables: [table.index, ...others] })
    if (table.label === '') about('Give every table a name.')
    if (!fitsInRoom(table, room)) about(`${table.label} doesn’t fit inside the room.`)
    for (const obstacle of room.obstacles) {
      if (overlaps(table, asPlaced(obstacle))) about(`${table.label} overlaps “${obstacle.label}”.`)
    }
    for (const other of placed.slice(order + 1)) {
      if (table.label !== '' && table.label === other.label) {
        about(`Two tables are called ${table.label}. Give each its own name.`, other.index)
      }
      if (overlaps(table, other)) about(`${table.label} overlaps ${other.label}.`, other.index)
    }
  })

  for (const type of tableTypes) {
    const used = placed.filter((table) => table.tableTypeId === type.id).length
    if (used > type.quantityOwned) {
      problems.push({ message: `Your venue owns ${type.quantityOwned} of “${type.name}”. This plan uses ${used}.`, tables: [] })
    }
  }
  const seats = placed.reduce((sum, table) => sum + table.seats, 0)
  if (seats > room.maxSeatedGuests) {
    problems.push({ message: `This room seats at most ${room.maxSeatedGuests} guests. These tables have ${seats} seats.`, tables: [] })
  }
  return problems
}

/** “Table 3”, using the lowest number that is free. */
export function nextTableLabel(tables: Pick<LayoutTable, 'label'>[]) {
  const taken = new Set(tables.map((table) => table.label.trim()))
  let number = 1
  while (taken.has(`Table ${number}`)) number++
  return `Table ${number}`
}

/** The first place where a new table fits, or the middle of a room that is full. */
export function findSpace({ room, tableTypes }: LayoutRules, tables: LayoutTable[], tableTypeId: string) {
  const type = tableTypes.find(({ id }) => id === tableTypeId)
  if (!room || !type) return null
  const others = tables.flatMap((table) => {
    const other = tableTypes.find(({ id }) => id === table.tableTypeId)
    return other ? [{ ...other, ...table }] : []
  })
  const taken: Placed[] = [...others, ...room.obstacles.map(asPlaced)]
  const [halfWidth, halfLength] = [Math.ceil(type.widthMm / 2), Math.ceil(type.lengthMm / 2)]
  const step = 250
  for (let yMm = halfLength; yMm + halfLength <= room.lengthMm; yMm += step) {
    for (let xMm = halfWidth; xMm + halfWidth <= room.widthMm; xMm += step) {
      const spot = { ...type, xMm, yMm, rotationDegrees: 0 }
      if (!taken.some((table) => overlaps(spot, table))) return { xMm, yMm }
    }
  }
  return { xMm: Math.round(room.widthMm / 2), yMm: Math.round(room.lengthMm / 2) }
}

const seatSchema = z.object({ tableId: z.uuid(), seatNumber: z.number().int().min(1).max(10_000) })
export type Seat = z.infer<typeof seatSchema>

/** `from` is where the person saw the guest, so a partner's change is never undone by accident. */
export const assignSeatSchema = z
  .object({ guestId: z.uuid(), from: seatSchema.nullable(), to: seatSchema.nullable() })
  .refine(({ from, to }) => from || to, { message: 'Choose a seat.' })

/** Why a guest can't have a seat (rule 4), or null if they can. */
export function seatRefusal(guest: { rsvp: Rsvp; invitedTo: InvitedTo }, seat: { number: number; ofSeats: number; taken: boolean }) {
  if (guest.rsvp !== 'attending') return 'Only guests who are coming can have a seat.'
  if (!isFed(guest)) return 'This guest is invited to the ceremony only, so they don’t need a seat.'
  if (!Number.isInteger(seat.number) || seat.number < 1 || seat.number > seat.ofSeats) return 'This table doesn’t have that seat.'
  if (seat.taken) return 'Someone already has that seat.'
  return null
}
