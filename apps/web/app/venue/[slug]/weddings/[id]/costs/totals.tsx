import { formatRand, type CostsOverview } from '@repo/core'

export function Totals({ overview }: { overview: CostsOverview }) {
  return (
    <dl className="flex flex-wrap gap-6">
      {[
        ['Total', overview.total],
        ['Paid', overview.paid],
        ['Still owed', overview.owed],
        ...(overview.late > 0 ? [['Late', overview.late] as const] : []),
      ].map(([label, amount]) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm">{label}</dt>
          <dd className={`text-2xl font-semibold ${label === 'Late' ? 'text-error' : ''}`}>{formatRand(Number(amount))}</dd>
        </div>
      ))}
    </dl>
  )
}
