import { describeAmount, supplyCategoryLabels, supplyColumns, toSupply } from '@repo/core'
import { venuePage } from '../../../../lib/venue-page'
import { ListPage } from '../list-page'

export default async function SuppliesPage({ params }: PageProps<'/venue/[slug]/supplies'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const { data } = await client.from('supply_items').select(supplyColumns).eq('venue_id', venue.id).order('name').throwOnError()
  return (
    <ListPage
      title="Usual supplies"
      intro="No supplies yet. Add what most weddings need, such as linen, chairs, flowers and drinks. Every new wedding starts with a copy."
      about="Every new wedding starts with a copy of this list. Couples don’t see it."
      icon="supplies"
      add="Add supply"
      base={`/venue/${slug}/supplies`}
      rows={data.map(toSupply).map((supply) => ({
        id: supply.id,
        name: supply.name,
        detail: [
          supplyCategoryLabels[supply.category],
          describeAmount(supply),
          ...(supply.supplier ? [`from ${supply.supplier}`] : []),
          `order ${supply.orderDaysBefore} ${supply.orderDaysBefore === 1 ? 'day' : 'days'} before`,
        ].join(' · '),
      }))}
    />
  )
}
