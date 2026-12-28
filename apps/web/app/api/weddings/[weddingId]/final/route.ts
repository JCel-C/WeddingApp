import { finalNumbers, finalProblems, type Readiness } from '@repo/core'
import { ApiError, respond } from '../../../../../lib/api'
import { requireCouple } from '../../../../../lib/couple-api'
import { readSnapshot } from '../../../../../lib/snapshot'
import { adminClient } from '../../../../../lib/supabase'
import { check } from '../../../../../lib/venue-api'

type Context = RouteContext<'/api/weddings/[weddingId]/final'>

/** What still stops the couple from submitting, and what they would submit. */
export async function GET(request: Request, { params }: Context) {
  return respond(async (): Promise<Readiness> => {
    const { p_wedding_id: id } = await requireCouple(request, (await params).weddingId)
    const [{ snapshot }, wedding] = await Promise.all([
      readSnapshot(id),
      adminClient()
        .from('weddings')
        .select('status, final_versions (version_number, submitted_at)')
        .eq('id', id)
        .order('version_number', { referencedTable: 'final_versions', ascending: false })
        .limit(1, { referencedTable: 'final_versions' })
        .single(),
    ])
    check(wedding.error)
    const [latest] = wedding.data!.final_versions
    return {
      finalised: wedding.data!.status === 'finalised',
      problems: finalProblems(snapshot),
      numbers: finalNumbers(snapshot),
      latest: latest ? { number: latest.version_number, submittedAt: latest.submitted_at } : null,
    }
  })
}

/** Submits the final numbers as the next version, if rule 9 allows it. */
export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const wedding = await requireCouple(request, (await params).weddingId)
    const { stored, snapshot } = await readSnapshot(wedding.p_wedding_id)
    const problems = finalProblems(snapshot)
    if (problems.length > 0) {
      throw new ApiError(409, 'Your numbers aren’t ready yet. Check what is still missing.', { problems })
    }
    // The database refuses this if anything changed since it was read.
    const { data, error } = await adminClient().rpc('submit_final', { ...wedding, p_snapshot: stored })
    check(error)
    return { version: data }
  }, 201)
}
