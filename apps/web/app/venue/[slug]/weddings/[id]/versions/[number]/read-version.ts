import 'server-only'
import { formatMoment, snapshotSchema } from '@repo/core'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { venuePage } from '../../../../../../../lib/venue-page'

const numberSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number)

/** One submitted version, or a "not found" page. */
export async function readVersion({ slug, id, number }: { slug: string; id: string; number: string }) {
  const { client, venue } = await venuePage(slug)
  const wanted = numberSchema.safeParse(number)
  if (!wanted.success || !z.uuid().safeParse(id).success) notFound()

  const read = async (version: number) => {
    const { data } = await client
      .from('final_versions')
      .select('snapshot, submitted_at')
      .eq('venue_id', venue.id)
      .eq('wedding_id', id)
      .eq('version_number', version)
      .maybeSingle()
      .throwOnError()
    if (!data) notFound()
    return { snapshot: snapshotSchema.parse(data.snapshot), submittedAt: formatMoment(data.submitted_at, venue.time_zone) }
  }
  const [version, wedding] = await Promise.all([
    read(wanted.data),
    client
      .from('weddings')
      .select('status, final_versions (version_number)')
      .eq('venue_id', venue.id)
      .eq('id', id)
      .single()
      .throwOnError(),
  ])
  const latest = Math.max(...wedding.data.final_versions.map(({ version_number }) => version_number))
  return {
    ...version,
    number: wanted.data,
    venueName: venue.name,
    base: `/venue/${slug}/weddings/${id}`,
    /** Why this version shouldn't be used, if so. */
    warning:
      latest > wanted.data
        ? `Out of date: version ${latest} has replaced this one.`
        : wedding.data.status === 'finalised'
          ? null
          : 'May be out of date: the wedding was reopened after this version.',
    read,
  }
}
export type Version = Awaited<ReturnType<typeof readVersion>>
