import { canManage, dateInZone, formatPlainDate, formatRand, paymentMethodLabels, type CostItem } from '@repo/core'
import { notFound } from 'next/navigation'
import { readCosts } from '../../../../../../lib/costs'
import { venuePage } from '../../../../../../lib/venue-page'
import { PageHead, Panel } from '../../../console'
import { DeleteButton } from '../../../save'
import { AddCost, CancelPayment, EditCost, RecordPayment } from './forms'
import { Totals } from './totals'

export default async function CostsPage({ params }: PageProps<'/venue/[slug]/weddings/[id]/costs'>) {
  const { slug, id } = await params
  const { client, venue, role } = await venuePage(slug)
  const { data: wedding } = await client
    .from('weddings')
    .select('couple_names')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!wedding) notFound()
  const overview = await readCosts(client, venue, id)
  const today = dateInZone(new Date(), venue.time_zone)
  const url = `/api/venues/${venue.id}/weddings/${id}`

  return (
    <>
      <PageHead
        title="Costs"
        back={{ href: `/venue/${slug}/weddings/${id}`, label: `Back to ${wedding.couple_names}` }}
      >
        The couple sees these costs and payments in their app. Guests never do. This isn’t a tax invoice.
      </PageHead>
      <Panel title="Overview" icon="money">
        <Totals overview={overview} />
      </Panel>
      {overview.costs.map((cost) => (
        <Panel
          key={cost.id}
          title={cost.description}
          action={<span className="text-lg font-semibold tabular-nums">{formatRand(cost.total)}</span>}
        >
          <Status cost={cost} />
          {cost.payments.length > 0 && (
            <ul className="divide-y divide-line border-y border-line" aria-label={`Payments for ${cost.description}`}>
              {cost.payments.map((payment) => {
                const what = `${formatRand(payment.amountCents)} on ${formatPlainDate(payment.paidOn)}`
                return (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                    <span className="min-w-0 break-words">
                      <span className={payment.cancelled === null ? '' : 'line-through'}>
                        {what}, {paymentMethodLabels[payment.method].toLowerCase()}
                        {payment.reference && ` (${payment.reference})`}
                      </span>
                      {payment.cancelled !== null && ` Cancelled: ${payment.cancelled}`}
                    </span>
                    {payment.cancelled === null && canManage(role, 'payments') && (
                      <CancelPayment url={`${url}/payments/${payment.id}/cancel`} what={what} />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-start gap-2">
            {cost.owed > 0 && (
              <RecordPayment
                url={`${url}/costs/${cost.id}/payments`}
                description={cost.description}
                owed={cost.owed}
                today={today}
              />
            )}
            <EditCost url={`${url}/costs`} cost={cost} />
            {cost.payments.length === 0 && <DeleteButton url={`${url}/costs/${cost.id}`} label="Delete cost" />}
          </div>
        </Panel>
      ))}
      <Panel title="Add a cost" icon="add">
        <AddCost url={`${url}/costs`} />
      </Panel>
    </>
  )
}

function Status({ cost }: { cost: CostItem }) {
  const due = cost.dueDate ? `due ${formatPlainDate(cost.dueDate)}` : 'no due date'
  return (
    <p className="text-sm">
      {cost.quantity > 1 && `${cost.quantity} × ${formatRand(cost.unitPriceCents)}. `}
      {cost.state === 'paid' ? (
        <strong>Paid in full.</strong>
      ) : (
        <>
          <strong className={cost.state === 'late' ? 'text-error' : ''}>
            {formatRand(cost.owed)} {cost.state === 'late' ? 'late' : 'still owed'}
          </strong>
          , {due}.
        </>
      )}
    </p>
  )
}
