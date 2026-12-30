import { formatMoment } from '@repo/core'
import Link from 'next/link'
import type { sessionClient } from '../../../../../lib/supabase'
import { emailsOf } from '../../../../../lib/venue-page'
import { ReopenButton } from './reopen-button'

interface Props {
  client: Awaited<ReturnType<typeof sessionClient>>
  venue: { id: string; time_zone: string }
  /** The wedding's own page. */
  base: string
  wedding: { id: string; finalised: boolean }
}

/** Every version the couple has submitted, newest first. */
export async function FinalVersions({ client, venue, base, wedding }: Props) {
  const { data: versions } = await client
    .from('final_versions')
    .select('version_number, submitted_at, submitted_by')
    .eq('venue_id', venue.id)
    .eq('wedding_id', wedding.id)
    .order('version_number', { ascending: false })
    .throwOnError()
  const emails = await emailsOf([...new Set(versions.flatMap(({ submitted_by }) => submitted_by ?? []))])

  return (
    <>
      {wedding.finalised ? (
        <>
          <p>The final numbers are in. The couple and their guests can’t change anything until you reopen the wedding.</p>
          <ReopenButton url={`/api/venues/${venue.id}/weddings/${wedding.id}/reopen`} />
        </>
      ) : versions.length > 0 ? (
        <p className="font-semibold">
          This wedding is open again, so version {versions[0]!.version_number} may be out of date. The couple needs to
          submit again.
        </p>
      ) : (
        <p>The couple hasn’t submitted their final numbers yet.</p>
      )}
      {versions.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Submitted versions">
          {versions.map(({ version_number: number, submitted_at, submitted_by }) => {
            const email = submitted_by && emails.get(submitted_by)
            return (
              <li key={number} className="flex flex-col gap-1 border-t border-line pt-3">
                <span className="break-words">
                  <strong>Version {number}</strong>, submitted {formatMoment(submitted_at, venue.time_zone)}
                  {email && ` by ${email}`}
                </span>
                <span className="flex flex-wrap gap-x-4">
                  {[
                    ['kitchen', 'Kitchen sheet'],
                    ['setup', 'Setup sheet'],
                    ...(number > 1 ? [['', 'What changed']] : []),
                  ].map(([path, label]) => (
                    <Link
                      key={label}
                      href={`${base}/versions/${number}${path && `/${path}`}`}
                      aria-label={`${label}, version ${number}`}
                      className="inline-flex min-h-11 items-center font-semibold underline"
                    >
                      {label}
                    </Link>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
