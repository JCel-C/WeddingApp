import { importSchema } from '@repo/core'
import { readBody, respond } from '../../../../../../lib/api'
import { requireCouple } from '../../../../../../lib/couple-api'
import { adminClient } from '../../../../../../lib/supabase'
import { check } from '../../../../../../lib/venue-api'

/** Adds a whole pasted list, or none of it. */
export async function POST(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/households/import'>) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { households } = await readBody(request, importSchema)
    const { data, error } = await adminClient().rpc('import_households', { ...wedding, p_data: households })
    check(error)
    return { guests: data }
  }, 201)
}
