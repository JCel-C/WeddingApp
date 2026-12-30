import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { PageHead, Panel } from '../../console'
import { TableForm } from './table-form'

export default async function TablePage({ params }: PageProps<'/venue/[slug]/tables/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  if (id === 'new') {
    return (
      <>
        <PageHead title="Add table" back={{ href: `/venue/${slug}/tables`, label: 'Back to the list' }} />
        <Panel title="Details" icon="table">
          <TableForm venueId={venue.id} slug={slug} />
        </Panel>
      </>
    )
  }

  const { data: table } = await client.from('table_types').select().eq('venue_id', venue.id).eq('id', id).maybeSingle()
  if (!table) notFound()
  return (
    <>
      <PageHead title={table.name} back={{ href: `/venue/${slug}/tables`, label: 'Back to the list' }} />
      <Panel title="Details" icon="table">
        <TableForm
          venueId={venue.id}
          slug={slug}
          id={table.id}
          table={{
            name: table.name,
            shape: table.shape === 'round' ? 'round' : 'rectangular',
            widthMm: table.width_mm,
            lengthMm: table.length_mm,
            seats: table.seats,
            quantityOwned: table.quantity_owned,
          }}
        />
      </Panel>
      <DeleteButton
        url={`/api/venues/${venue.id}/table-types/${table.id}`}
        label="Delete table"
        then={`/venue/${slug}/tables`}
      />
    </>
  )
}
