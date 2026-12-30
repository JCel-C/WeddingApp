import { formatRand, type CostsOverview } from '@repo/core'
import { Figures } from '../../../console'

export function Totals({ overview }: { overview: CostsOverview }) {
  return (
    <Figures
      rows={[
        { label: 'Total', value: formatRand(overview.total) },
        { label: 'Paid', value: formatRand(overview.paid) },
        { label: 'Still owed', value: formatRand(overview.owed) },
        ...(overview.late > 0 ? [{ label: 'Late', value: formatRand(overview.late), alarm: true }] : []),
      ]}
    />
  )
}
