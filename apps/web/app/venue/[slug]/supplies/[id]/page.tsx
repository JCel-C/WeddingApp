import { supplyColumns, toSupply } from '@repo/core'
import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { PageHead, Panel } from '../../console'
import { SupplyForm } from '../../supply-form'

export default async function SupplyPage({ params }: PageProps<'/venue/[slug]/supplies/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const list = `/venue/${slug}/supplies`
  const url = `/api/venues/${venue.id}/supplies`
  if (id === 'new') {
    return (
      <>
        <PageHead title="Add supply" back={{ href: `/venue/${slug}/supplies`, label: 'Back to the list' }} />
        <Panel title="Details" icon="supplies">
          <SupplyForm url={url} then={list} />
        </Panel>
      </>
    )
  }

  const { data } = await client.from('supply_items').select(supplyColumns).eq('venue_id', venue.id).eq('id', id).maybeSingle()
  if (!data) notFound()
  return (
    <>
      <PageHead title={data.name} back={{ href: `/venue/${slug}/supplies`, label: 'Back to the list' }} />
      <p className="text-muted">Weddings that already have this keep their own copy, so change it there too if you need to.</p>
      <Panel title="Details" icon="supplies">
        <SupplyForm url={url} supply={toSupply(data)} then={list} />
      </Panel>
      <DeleteButton url={`${url}/${data.id}`} label="Delete supply" then={list} />
    </>
  )
}
