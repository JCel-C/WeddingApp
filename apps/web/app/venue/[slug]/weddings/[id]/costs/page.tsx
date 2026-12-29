import { canManage, dateInZone, formatPlainDate, formatRand, paymentMethodLabels, type CostItem } from '@repo/core'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { readCosts } from '../../../../../../lib/costs'
import { venuePage } from '../../../../../../lib/venue-page'
import { Card } from '../../../../../ui'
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
      <Link href={`/venue/${slug}/weddings/${id}`} className="self-start py-2 underline">
        Back to {wedding.couple_names}
      </Link>
      <h1 className="text-2xl break-words">Costs</h1>
      <p>
        The couple sees these costs and payments in their app. Guests never do. This isn’t a tax invoice.
      </p>
      <Card>
        <h2 className="text-lg font-semibold">Overview</h2>
        <Totals overview={overview} />
      </Card>
      {overview.costs.map((cost) => (
        <Card key={cost.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="min-w-0 text-lg font-semibold break-words">{cost.description}</h2>
            <span className="text-lg font-semibold">{formatRand(cost.total)}</span>
          </div>
          <Status cost={cost} />
          {cost.payments.length > 0 && (
            <ul className="flex flex-col gap-3" aria-label={`Payments for ${cost.description}`}>
              {cost.payments.map((payment) => {
                const what = `${formatRand(payment.amountCents)} on ${formatPlainDate(payment.paidOn)}`
                return (
                  <li key={payment.id} className="flex flex-col items-start gap-2 border-t border-line pt-3">
                    <span className="break-words">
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
        </Card>
      ))}
      <Card>
        <h2 className="text-lg font-semibold">Add a cost</h2>
        <AddCost url={`${url}/costs`} />
      </Card>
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
