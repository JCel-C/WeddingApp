import { finalNumbers } from '@repo/core'
import { readSnapshot } from '../../../../../lib/snapshot'
import { Figures } from '../../console'
import { NumbersTables } from './numbers-tables'
import { RefreshOften } from './refresh-often'

/** The headcount as it is now. The page has already checked who is asking. */
export async function LiveNumbers({ weddingId }: { weddingId: string }) {
  const numbers = finalNumbers((await readSnapshot(weddingId)).snapshot)
  return (
    <>
      <RefreshOften />
      <p className="text-sm text-muted">Updates by itself every 10 seconds. These can change until the couple submits.</p>
      <Figures
        rows={[
          ...(numbers.hasParts
            ? [
                { label: 'At the reception', value: numbers.coming.total },
                { label: 'At the ceremony', value: numbers.ceremony.total },
              ]
            : [{ label: 'Coming', value: numbers.coming.total }]),
          { label: 'Not coming', value: numbers.declined },
          { label: 'No reply', value: numbers.pending },
        ]}
      />
      {numbers.coming.total + numbers.ceremony.total > 0 && <NumbersTables numbers={numbers} />}
    </>
  )
}
