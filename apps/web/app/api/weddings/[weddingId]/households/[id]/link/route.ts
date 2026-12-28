import { ApiError, respond } from '../../../../../../../lib/api'
import { householdId, requireCouple } from '../../../../../../../lib/couple-api'
import { guestLinkPath } from '../../../../../../../lib/guest-links'
import { adminClient } from '../../../../../../../lib/supabase'
import { check } from '../../../../../../../lib/venue-api'

type Context = RouteContext<'/api/weddings/[weddingId]/households/[id]/link'>

/** The household's private link. The app adds the web address in front. */
export async function GET(request: Request, { params }: Context) {
  return respond(async () => {
    const { weddingId, id } = await params
    await requireCouple(request, weddingId)
    const { data, error } = await adminClient()
      .from('households')
      .select('id, link_version')
      .eq('wedding_id', weddingId)
      .eq('id', householdId(id))
      .maybeSingle()
    if (error) throw new Error(`Could not read a household: ${error.code}`)
    if (!data) throw new ApiError(404, 'That household is no longer on your list.')
    return { path: guestLinkPath(data.id, data.link_version) }
  })
}

/** Stops the link that was shared. The next one is different. */
export async function DELETE(request: Request, { params }: Context) {
  return respond(async () => {
    const { weddingId, id } = await params
    const wedding = await requireCouple(request, weddingId)
    const { error } = await adminClient().rpc('cancel_guest_link', { ...wedding, p_id: householdId(id) })
    check(error)
    return {}
  })
}
