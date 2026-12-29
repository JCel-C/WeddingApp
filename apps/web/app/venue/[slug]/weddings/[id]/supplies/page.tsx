import { describeAmount, formatPlainDate, supplyCategoryLabels, type WeddingSupply } from '@repo/core'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { readSupplies } from '../../../../../../lib/supplies'
import { venuePage } from '../../../../../../lib/venue-page'
import { Card } from '../../../../../ui'
import { DeleteButton } from '../../../save'
import { AddSupply, AddUsual, EditSupply, OrderSupply } from './forms'
import { basedOn, SupplySummary } from './summary'

export default async function WeddingSuppliesPage({ params }: PageProps<'/venue/[slug]/weddings/[id]/supplies'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug)
  const { data: wedding } = await client
    .from('weddings')
    .select('couple_names, wedding_date')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!wedding) notFound()
  const [overview, usual] = await Promise.all([
    readSupplies(client, venue, { id, date: wedding.wedding_date }),
    client.from('supply_items').select('id, name').eq('venue_id', venue.id).order('name').throwOnError(),
  ])
  const copied = new Set(overview.supplies.map((supply) => supply.supplyItemId))
  const missing = usual.data.filter((item) => !copied.has(item.id)).map((item) => item.name)
  const url = `/api/venues/${venue.id}/weddings/${id}/supplies`
  const base = `/venue/${slug}/weddings/${id}`

  return (
    <>
      <Link href={base} className="self-start py-2 underline">
        Back to {wedding.couple_names}
      </Link>
      <h1 className="text-2xl break-words">Supplies</h1>
      <p>Only your team sees this list. Couples and guests don’t.</p>
      <Card>
        <h2 className="text-lg font-semibold">Overview</h2>
        <SupplySummary overview={overview} />
        <p>Quantities follow {basedOn(overview)}</p>
        {overview.supplies.length > 0 && (
          <Link href={`${base}/supplies/sheet`} className="self-start py-2 underline">
            Supply sheet to print
          </Link>
        )}
      </Card>
      {missing.length > 0 && (
        <Card>
          <h2 className="text-lg font-semibold">Usual supplies</h2>
          <AddUsual url={url} names={missing} />
        </Card>
      )}
      {overview.groups.map(({ category, supplies }) => (
        <Card key={category}>
          <h2 className="text-lg font-semibold">{supplyCategoryLabels[category]}</h2>
          <ul aria-label={supplyCategoryLabels[category]} className="flex flex-col gap-4">
            {supplies.map((supply) => (
              <li key={supply.id} className="flex flex-col gap-2 border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="min-w-0 font-semibold break-words">{supply.name}</h3>
                  <span className="shrink-0 text-lg font-semibold">
                    {supply.needed} <span className="text-sm font-normal">needed</span>
                  </span>
                </div>
                <Status supply={supply} />
                <p className="text-sm break-words text-muted">
                  {describeAmount(supply)}. {supply.supplier ? `From ${supply.supplier}.` : 'No supplier yet.'}
                </p>
                <div className="flex flex-wrap items-start gap-2">
                  <OrderSupply url={url} supply={supply} />
                  <EditSupply url={url} supply={supply} counts={overview.counts} />
                  {supply.status === 'to_order' && <DeleteButton url={`${url}/${supply.id}`} label={`Remove ${supply.name}`} />}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <Card>
        <h2 className="text-lg font-semibold">Add something for this wedding</h2>
        <AddSupply url={url} counts={overview.counts} />
      </Card>
    </>
  )
}

function Status({ supply }: { supply: WeddingSupply }) {
  if (supply.short > 0) {
    return (
      <p className="text-error">
        <strong>
          Ordered {supply.ordered}, now need {supply.needed}.
        </strong>{' '}
        {supply.short} too few.
      </p>
    )
  }
  if (supply.status !== 'to_order') {
    return (
      <p>
        <strong>{supply.status === 'arrived' ? 'Arrived' : 'Ordered'}:</strong> {supply.ordered}.
      </p>
    )
  }
  return (
    <p className={supply.late ? 'text-error' : ''}>
      <strong>{supply.late ? 'Late to order' : 'To order'}</strong>, {supply.late ? 'was due by' : 'by'}{' '}
      {formatPlainDate(supply.orderBy)}.
    </p>
  )
}
