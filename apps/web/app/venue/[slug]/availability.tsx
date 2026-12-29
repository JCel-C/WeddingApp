import { formatPlainDate, venueAvailability } from '@repo/core'
import Link from 'next/link'
import type { venuePage } from '../../../lib/venue-page'
import { Button, Card, Field } from '../../ui'

/** Which rooms and tables are free on one date, worked out from the weddings on it. */
export async function Availability(props: {
  client: Awaited<ReturnType<typeof venuePage>>['client']
  venueId: string
  date: string
  /** Where rooms and tables are set up, for those who may. */
  admin: string | null
}) {
  const { client, venueId, date, admin } = props
  const [rooms, tableTypes, weddings] = await Promise.all([
    client.from('rooms').select('id, name, max_seated_guests').eq('venue_id', venueId).order('name').throwOnError(),
    client.from('table_types').select('id, name, seats, quantity_owned').eq('venue_id', venueId).order('name').throwOnError(),
    client
      .from('weddings')
      .select('couple_names, room_id, layout_tables (table_type_id)')
      .eq('venue_id', venueId)
      .eq('wedding_date', date)
      .order('couple_names')
      .throwOnError(),
  ])
  const found = venueAvailability({
    rooms: rooms.data.map((room) => ({ id: room.id, name: room.name, maxSeatedGuests: room.max_seated_guests })),
    tableTypes: tableTypes.data.map((type) => ({
      id: type.id,
      name: type.name,
      seats: type.seats,
      quantityOwned: type.quantity_owned,
    })),
    weddings: weddings.data.map((wedding) => ({
      coupleNames: wedding.couple_names,
      roomId: wedding.room_id,
      tables: wedding.layout_tables.map((table) => table.table_type_id),
    })),
  })

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Available on {formatPlainDate(date)}</h2>
        <form className="flex flex-wrap items-end gap-2">
          <Field key={date} label="Date" type="date" name="date" defaultValue={date} required />
          <Button type="submit">Show</Button>
        </form>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-2" aria-label="Rooms available">
          <p className="text-xl font-semibold">
            {found.freeRooms} of {found.rooms.length} {found.rooms.length === 1 ? 'room' : 'rooms'} free
          </p>
          <ul>
            {found.rooms.map((room) => (
              <li key={room.id} className="border-t border-line py-2">
                <span className="font-medium break-words">{room.name}</span>
                <span className="block text-sm">
                  Seats up to {room.maxSeatedGuests}.{' '}
                  {room.usedBy.length === 0 ? (
                    'Free.'
                  ) : (
                    <span className={room.usedBy.length > 1 ? 'font-semibold text-error' : ''}>
                      {room.usedBy.length > 1 && `${room.usedBy.length} weddings in this room: `}
                      {room.usedBy.length === 1 && 'Used by '}
                      {room.usedBy.join('; ')}.
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2" aria-label="Tables available">
          <p className="text-xl font-semibold">
            {found.freeTables} of {found.ownedTables} {found.ownedTables === 1 ? 'table' : 'tables'} free
          </p>
          <ul>
            {found.tables.map((type) => (
              <li key={type.id} className="border-t border-line py-2">
                <span className="font-medium break-words">{type.name}</span>
                <span className="block text-sm">
                  {type.free} of {type.quantityOwned} free, {type.seats} seats each.
                  {type.short > 0 && (
                    <span className="font-semibold text-error"> The weddings on this date plan {type.short} too many.</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {found.freeTables > 0 && <p className="text-sm">The free tables seat {found.freeSeats} guests.</p>}
          {found.withoutPlan.length > 0 && (
            <p className="text-sm">No tables placed yet by: {found.withoutPlan.join('; ')}. They will still need some.</p>
          )}
        </section>
      </div>
      {admin && (
        <Link href={admin} className="self-start py-2 underline">
          Change what you have
        </Link>
      )}
    </Card>
  )
}
