import { layoutProblems, planColumns, tableTypeColumns, toPlan } from '@repo/core'
import type { sessionClient } from '../../../../../lib/supabase'
import { RoomPlan } from '../../rooms/[id]/room-plan'

/** The plan the couple made, and who sits where. The venue can't change it. */
export async function WeddingPlan({
  client,
  venueId,
  weddingId,
}: {
  client: Awaited<ReturnType<typeof sessionClient>>
  venueId: string
  weddingId: string
}) {
  const [wedding, types, guests] = await Promise.all([
    client.from('weddings').select(planColumns).eq('venue_id', venueId).eq('id', weddingId).single().throwOnError(),
    client.from('table_types').select(tableTypeColumns).eq('venue_id', venueId).throwOnError(),
    // Read through seats, because one read returns at most 1,000 rows.
    client
      .from('layout_tables')
      .select('seat_assignments (guests (id, name))')
      .eq('venue_id', venueId)
      .eq('wedding_id', weddingId)
      .throwOnError(),
  ])
  const { rules, tables } = toPlan(wedding.data, types.data)
  if (!rules.room) return <p>Choose a room below, so the couple can place their tables.</p>
  if (tables.length === 0) return <p>The couple hasn’t placed any tables yet.</p>

  const names = new Map(
    guests.data.flatMap((table) => table.seat_assignments.map(({ guests: guest }) => [guest.id, guest.name] as const)),
  )
  const problems = layoutProblems(rules, tables)
  const drawn = tables.flatMap((table) => {
    const type = rules.tableTypes.find(({ id }) => id === table.tableTypeId)
    return type ? [{ ...table, type }] : []
  })

  return (
    <>
      {problems.length > 0 && (
        <div className="text-error">
          <p className="font-semibold">The room or tables have changed, so the couple needs to fix this plan:</p>
          <ul className="list-disc pl-5">
            {problems.map(({ message }) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      <RoomPlan {...rules.room} tables={drawn} />
      <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {drawn.map(({ id, label, type, seats }) => (
          <li key={id} className="min-w-0 rounded-xl bg-background p-4 break-words">
            <h3 className="font-semibold">{label}</h3>
            <p className="text-sm text-muted">
              {type.name}, {seats.length} of {type.seats} seats taken
            </p>
            <ul className="mt-2 text-sm empty:hidden" aria-label={`Seats at ${label}`}>
              {seats.map(({ guestId, seatNumber }) => (
                <li key={guestId}>
                  Seat {seatNumber}: {names.get(guestId)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}
