import { answersSchema, assignSeatSchema, invitedToSchema, seatRefusal } from '@repo/core'
import { ApiError, readBody, requireUser, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

/** Seats a guest, moves them, or takes them off a table. */
export async function PUT(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/seats'>) {
  return respond(async () => {
    const { weddingId } = await params
    const wedding = await requireCouple(request, weddingId)
    const { guestId, from, to } = await readBody(request, assignSeatSchema)

    if (to) {
      const { client } = await requireUser(request)
      const [guest, table] = await Promise.all([
        client.from('guests').select('rsvp, households (invited_to)').eq('wedding_id', weddingId).eq('id', guestId).maybeSingle(),
        client
          .from('layout_tables')
          .select('table_types (seats), seat_assignments (guest_id, seat_number)')
          .eq('wedding_id', weddingId)
          .eq('id', to.tableId)
          .maybeSingle(),
      ])
      if (guest.error || table.error) throw new Error('The seat could not be checked')
      if (!guest.data) throw new ApiError(404, 'That guest is no longer on your list.')
      if (!table.data) throw new ApiError(404, 'That table is no longer in your room plan.')
      const refusal = seatRefusal(
        {
          rsvp: answersSchema.shape.rsvp.parse(guest.data.rsvp),
          invitedTo: invitedToSchema.parse(guest.data.households.invited_to),
        },
        {
          number: to.seatNumber,
          ofSeats: table.data.table_types.seats,
          taken: table.data.seat_assignments.some((seat) => seat.seat_number === to.seatNumber && seat.guest_id !== guestId),
        },
      )
      if (refusal) throw new ApiError(409, refusal)
    }

    // The database checks again, in case something changed at the same moment.
    const { error } = await adminClient().rpc('assign_seat', {
      ...wedding,
      p_guest_id: guestId,
      // The generated types don't say that these can be null.
      p_from_table: (from?.tableId ?? null) as string,
      p_from_seat: (from?.seatNumber ?? null) as number,
      p_to_table: (to?.tableId ?? null) as string,
      p_to_seat: (to?.seatNumber ?? null) as number,
    })
    check(error)
    return {}
  })
}
