import { finalNumbers } from '@repo/core'
import { readSnapshot } from '../../../../../lib/snapshot'
import { NumbersTables } from './numbers-tables'
import { RefreshOften } from './refresh-often'

/** The headcount as it is now. The page has already checked who is asking. */
export async function LiveNumbers({ weddingId }: { weddingId: string }) {
  const numbers = finalNumbers((await readSnapshot(weddingId)).snapshot)
  return (
    <>
      <RefreshOften />
      <p className="text-sm text-muted">Updates by itself every 10 seconds. These can change until the couple submits.</p>
      <dl className="flex flex-wrap gap-6">
        {[
          ...(numbers.hasParts
            ? ([['At the reception', numbers.coming.total], ['At the ceremony', numbers.ceremony.total]] as const)
            : ([['Coming', numbers.coming.total]] as const)),
          ['Not coming', numbers.declined],
          ['No reply', numbers.pending],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm">{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {numbers.coming.total + numbers.ceremony.total > 0 && <NumbersTables numbers={numbers} />}
    </>
  )
}
