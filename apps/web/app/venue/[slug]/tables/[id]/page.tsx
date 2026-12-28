import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { TableForm } from './table-form'

export default async function TablePage({ params }: PageProps<'/venue/[slug]/tables/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  if (id === 'new') {
    return (
      <>
        <h1 className="text-2xl font-semibold">Add table</h1>
        <TableForm venueId={venue.id} slug={slug} />
      </>
    )
  }

  const { data: table } = await client
    .from('table_types')
    .select()
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!table) notFound()
  return (
    <>
      <h1 className="text-2xl font-semibold">{table.name}</h1>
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
      <DeleteButton
        url={`/api/venues/${venue.id}/table-types/${table.id}`}
        label="Delete table"
        then={`/venue/${slug}/tables`}
      />
    </>
  )
}
