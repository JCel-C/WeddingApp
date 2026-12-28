import { offerDishSchema } from '@repo/core'
import { z } from 'zod'
import { ApiError, readBody, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

const result = z.discriminatedUnion('saved', [
  z.object({ saved: z.literal(true) }),
  z.object({ saved: z.literal(false), guests: z.number() }),
])

/** Offers a dish to guests, or stops offering it. */
export async function PUT(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/dishes'>) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { itemId, offered, confirmedGuests } = await readBody(request, offerDishSchema)
    const { data, error } = await adminClient().rpc('set_dish_offered', {
      ...wedding,
      p_item_id: itemId,
      p_offered: offered,
      p_confirmed_guests: confirmedGuests ?? 0,
    })
    check(error)
    const outcome = result.parse(data)
    if (!outcome.saved) {
      throw new ApiError(409, 'Guests have already chosen this dish.', { confirm: { guests: outcome.guests } })
    }
    return {}
  })
}
