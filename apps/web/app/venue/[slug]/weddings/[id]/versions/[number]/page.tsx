import { versionChanges, type Change } from '@repo/core'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Card } from '../../../../../../ui'
import { readVersion } from './read-version'
import { cell } from './sheet'

/** What changed since an earlier version: the one before, unless another is asked for. */
export default async function VersionPage({ params, searchParams }: PageProps<'/venue/[slug]/weddings/[id]/versions/[number]'>) {
  const version = await readVersion(await params)
  const { since } = await searchParams
  const { number, base, snapshot } = version
  const earlier = since === undefined ? number - 1 : Number(since)
  if (!Number.isInteger(earlier) || earlier < 1 || earlier >= number) notFound()

  const changes = versionChanges((await version.read(earlier)).snapshot, snapshot)
  const others = Array.from({ length: number - 1 }, (_, index) => index + 1).filter((other) => other !== earlier)
  const nothing = Object.values(changes).every((list) => list.length === 0)
  return (
    <>
      <Link href={base} className="underline">
        Back to {snapshot.coupleNames}
      </Link>
      <h1 className="text-2xl font-semibold">
        What changed from version {earlier} to version {number}
      </h1>
      {others.length > 0 && (
        <p className="flex flex-wrap gap-x-4">
          Compare with:
          {others.map((other) => (
            <Link key={other} href={`${base}/versions/${number}?since=${other}`} className="underline">
              Version {other}
            </Link>
          ))}
        </p>
      )}
      {nothing && <p>Nothing changed between these versions.</p>}
      <Changes title="Kitchen numbers" about="" changes={changes.numbers} />
      <Changes title="Guests" about="Guest" changes={changes.guests} />
      <Changes title="Room and tables" about="Part" changes={changes.setup} />
    </>
  )
}

function Changes({ title, about, changes }: { title: string; about: string; changes: Change[] }) {
  if (changes.length === 0) return null
  return (
    <Card>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-lg table-fixed border-collapse">
          <thead>
            <tr>
              {about && <th scope="col" className={cell}>{about}</th>}
              <th scope="col" className={cell}>What</th>
              <th scope="col" className={cell}>Before</th>
              <th scope="col" className={cell}>Now</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((change) => (
              <tr key={`${change.about} ${change.what} ${change.before} ${change.after}`}>
                {about && <td className={cell}>{change.about}</td>}
                <td className={cell}>{change.what}</td>
                {/* Spaces are kept, because allergies are shown word for word. */}
                <td className={`${cell} whitespace-pre-wrap`}>{change.before || 'None'}</td>
                <td className={`${cell} font-semibold whitespace-pre-wrap`}>{change.after || 'None'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
