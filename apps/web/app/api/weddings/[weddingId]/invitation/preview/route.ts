import { respond } from '../../../../../../lib/api'
import { requireCouple } from '../../../../../../lib/couple-api'
import { previewPath } from '../../../../../../lib/guest-links'

/** Where the couple sees their invitation as a guest does. The app adds the web address in front. */
export async function GET(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/invitation/preview'>) {
  return respond(async () => {
    const { p_wedding_id: weddingId } = await requireCouple(request, (await params).weddingId)
    return { path: previewPath(weddingId, new Date()) }
  })
}
