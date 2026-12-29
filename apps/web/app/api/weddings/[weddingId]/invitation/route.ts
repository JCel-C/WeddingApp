import { saveInvitationSchema } from '@repo/core'
import { readBody, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

/** What the couple tells their guests. */
export async function PUT(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/invitation'>) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { version, data } = await readBody(request, saveInvitationSchema)
    const saved = await adminClient().rpc('save_invitation_card', { ...wedding, p_version: version, p_data: data })
    check(saved.error)
    return { version: saved.data! }
  })
}
