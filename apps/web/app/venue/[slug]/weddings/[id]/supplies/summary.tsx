import type { SuppliesOverview } from '@repo/core'

export function SupplySummary({ overview }: { overview: SuppliesOverview }) {
  return (
    <dl className="flex flex-wrap gap-6">
      {[
        ['To order', overview.toOrder],
        ['Ordered', overview.ordered],
        ['Arrived', overview.arrived],
        ...(overview.late > 0 ? [['Late to order', overview.late] as const] : []),
        ...(overview.short > 0 ? [['Too few ordered', overview.short] as const] : []),
      ].map(([label, count], index) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm">{label}</dt>
          <dd className={`text-2xl font-semibold ${index > 2 ? 'text-error' : ''}`}>{count}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the quantities follow, in one sentence. */
export function basedOn({ counts, waiting }: { counts: { guests: number; tables: number }; waiting: number }) {
  const some = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`
  return `${some(counts.guests, 'guest', 'guests')} coming to the reception and ${some(counts.tables, 'table', 'tables')} in the room plan.${
    waiting > 0 ? ` ${some(waiting, 'guest still has', 'guests still have')} to reply, so you may need more.` : ''
  }`
}
