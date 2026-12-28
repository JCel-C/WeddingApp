import { saveHouseholdSchema } from '@repo/core'
import { readBody, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

export async function POST(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/households'>) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { data } = await readBody(request, saveHouseholdSchema)
    // The function takes null for something new, which the generated types don't show.
    const result = await adminClient().rpc('save_household', {
      ...wedding,
      p_id: null as unknown as string,
      p_version: null as unknown as number,
      p_data: data,
    })
    check(result.error)
    return { id: result.data }
  }, 201)
}
