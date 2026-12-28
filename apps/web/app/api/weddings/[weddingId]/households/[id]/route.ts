import { saveHouseholdSchema } from '@repo/core'
import { ApiError, readBody, respond } from '../../../../../../lib/api'
import { householdId, requireCouple } from '../../../../../../lib/couple-api'
import { adminClient } from '../../../../../../lib/supabase'
import { check } from '../../../../../../lib/venue-api'

type Context = RouteContext<'/api/weddings/[weddingId]/households/[id]'>

export async function PUT(request: Request, { params }: Context) {
  return respond(async () => {
    const { weddingId, id } = await params
    const wedding = await requireCouple(request, weddingId)
    const { version, data } = await readBody(request, saveHouseholdSchema)
    if (version === undefined) throw new ApiError(400, 'Some details are not valid.')
    const result = await adminClient().rpc('save_household', {
      ...wedding,
      p_id: householdId(id),
      p_version: version,
      p_data: data,
    })
    check(result.error)
    return { id: result.data }
  })
}

export async function DELETE(request: Request, { params }: Context) {
  return respond(async () => {
    const { weddingId, id } = await params
    const wedding = await requireCouple(request, weddingId)
    const { error } = await adminClient().rpc('delete_household', { ...wedding, p_id: householdId(id) })
    check(error)
    return {}
  })
}
