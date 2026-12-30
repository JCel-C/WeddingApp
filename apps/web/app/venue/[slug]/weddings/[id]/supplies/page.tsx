import { describeAmount, formatPlainDate, supplyCategoryLabels, type WeddingSupply } from '@repo/core'
import { notFound } from 'next/navigation'
import { readSupplies } from '../../../../../../lib/supplies'
import { venuePage } from '../../../../../../lib/venue-page'
import { LinkButton, PageHead, Panel } from '../../../console'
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
      <PageHead
        title="Supplies"
        back={{ href: base, label: `Back to ${wedding.couple_names}` }}
        action={
          overview.supplies.length > 0 && (
            <LinkButton href={`${base}/supplies/sheet`} icon="checklist" quiet>
              Supply sheet to print
            </LinkButton>
          )
        }
      >
        Only your team sees this list. Couples and guests don’t.
      </PageHead>
      <Panel title="Overview" icon="supplies">
        <SupplySummary overview={overview} />
        <p className="text-sm text-muted">Quantities follow {basedOn(overview)}</p>
      </Panel>
      {missing.length > 0 && (
        <Panel title="Usual supplies">
          <AddUsual url={url} names={missing} />
        </Panel>
      )}
      {overview.groups.map(({ category, supplies }) => (
        <Panel key={category} title={supplyCategoryLabels[category]}>
          <ul aria-label={supplyCategoryLabels[category]} className="divide-y divide-line border-t border-line">
            {supplies.map((supply) => (
              <li key={supply.id} className="flex flex-col gap-2 pt-5 pb-5 last:pb-0">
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
                  {supply.status === 'to_order' && (
                    <DeleteButton url={`${url}/${supply.id}`} label={`Remove ${supply.name}`} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
      <Panel title="Add something for this wedding" icon="add">
        <AddSupply url={url} counts={overview.counts} />
      </Panel>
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
