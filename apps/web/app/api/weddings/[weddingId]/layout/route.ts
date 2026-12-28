import { layoutProblems, saveLayoutSchema, type LayoutRules } from '@repo/core'
import { z } from 'zod'
import { ApiError, readBody, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

const result = z.discriminatedUnion('saved', [
  z.object({ saved: z.literal(true) }),
  z.object({ saved: z.literal(false), guests: z.number() }),
])

/** Replaces the whole room plan, if it follows every rule. */
export async function PUT(request: Request, { params }: RouteContext<'/api/weddings/[weddingId]/layout'>) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { version, tables, confirmedGuests } = await readBody(request, saveLayoutSchema)
    const rules = await adminClient().rpc('layout_rules', { p_wedding_id: wedding.p_wedding_id })
    check(rules.error)
    const [problem] = layoutProblems(rules.data as unknown as LayoutRules, tables)
    if (problem) throw new ApiError(409, problem.message)

    // The database refuses this if the rules changed since they were read.
    const { data, error } = await adminClient().rpc('save_layout', {
      ...wedding,
      p_version: version,
      p_rules: rules.data,
      p_confirmed_guests: confirmedGuests ?? 0,
      p_tables: tables,
    })
    check(error)
    const outcome = result.parse(data)
    if (!outcome.saved) {
      throw new ApiError(409, 'Guests are seated at a table you removed.', { confirm: { guests: outcome.guests } })
    }
    return {}
  })
}
