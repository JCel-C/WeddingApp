import type { SuppliesOverview } from '@repo/core'
import { Figures } from '../../../console'

export function SupplySummary({ overview }: { overview: SuppliesOverview }) {
  return (
    <Figures
      rows={[
        { label: 'To order', value: overview.toOrder },
        { label: 'Ordered', value: overview.ordered },
        { label: 'Arrived', value: overview.arrived },
        ...(overview.late > 0 ? [{ label: 'Late to order', value: overview.late, alarm: true }] : []),
        ...(overview.short > 0 ? [{ label: 'Too few ordered', value: overview.short, alarm: true }] : []),
      ]}
    />
  )
}

/** What the quantities follow, in one sentence. */
export function basedOn({ counts, waiting }: { counts: { guests: number; tables: number }; waiting: number }) {
  const some = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`
  return `${some(counts.guests, 'guest', 'guests')} coming to the reception and ${some(counts.tables, 'table', 'tables')} in the room plan.${
    waiting > 0 ? ` ${some(waiting, 'guest still has', 'guests still have')} to reply, so you may need more.` : ''
  }`
}
