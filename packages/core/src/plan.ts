import type { LayoutRules } from './layout'
import { tableTypeSchema } from './setup'

/** What the app and the venue console read from a wedding to show its plan. */
export const planColumns = `layout_version,
  rooms (width_mm, length_mm, max_seated_guests, room_obstacles (id, label, x_mm, y_mm, width_mm, length_mm)),
  layout_tables (id, table_type_id, label, x_mm, y_mm, rotation_degrees, seat_assignments (guest_id, seat_number))` as const

export const tableTypeColumns = 'id, name, shape, width_mm, length_mm, seats, quantity_owned' as const

interface WeddingRow {
  layout_version: number
  rooms: {
    width_mm: number
    length_mm: number
    max_seated_guests: number
    room_obstacles: { id: string; label: string; x_mm: number; y_mm: number; width_mm: number; length_mm: number }[]
  } | null
  layout_tables: {
    id: string
    table_type_id: string
    label: string
    x_mm: number
    y_mm: number
    rotation_degrees: number
    seat_assignments: { guest_id: string; seat_number: number }[]
  }[]
}

interface TableTypeRow {
  id: string
  name: string
  shape: string
  width_mm: number
  length_mm: number
  seats: number
  quantity_owned: number
}

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

/** Turns stored rows into a plan, always in the same order: “Table 2” before “Table 10”. */
export function toPlan(wedding: WeddingRow, types: TableTypeRow[]) {
  const room = wedding.rooms
  const rules: LayoutRules = {
    room: room && {
      widthMm: room.width_mm,
      lengthMm: room.length_mm,
      maxSeatedGuests: room.max_seated_guests,
      obstacles: [...room.room_obstacles]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((obstacle) => ({
          label: obstacle.label,
          xMm: obstacle.x_mm,
          yMm: obstacle.y_mm,
          widthMm: obstacle.width_mm,
          lengthMm: obstacle.length_mm,
        })),
    },
    tableTypes: types
      .map((type) => ({
        id: type.id,
        name: type.name,
        shape: tableTypeSchema.shape.shape.parse(type.shape),
        widthMm: type.width_mm,
        lengthMm: type.length_mm,
        seats: type.seats,
        quantityOwned: type.quantity_owned,
      }))
      .sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id)),
  }
  return {
    version: wedding.layout_version,
    rules,
    tables: wedding.layout_tables
      .map((table) => ({
        id: table.id,
        tableTypeId: table.table_type_id,
        label: table.label,
        xMm: table.x_mm,
        yMm: table.y_mm,
        rotationDegrees: table.rotation_degrees,
        seats: table.seat_assignments
          .map((seat) => ({ guestId: seat.guest_id, seatNumber: seat.seat_number }))
          .sort((a, b) => a.seatNumber - b.seatNumber),
      }))
      .sort((a, b) => byName(a.label, b.label)),
  }
}
export type Plan = ReturnType<typeof toPlan>
