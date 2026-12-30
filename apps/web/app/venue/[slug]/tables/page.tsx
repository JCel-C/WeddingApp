import { mmToMetres } from '@repo/core'
import { venuePage } from '../../../../lib/venue-page'
import { ListPage } from '../list-page'

export default async function TablesPage({ params }: PageProps<'/venue/[slug]/tables'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const { data } = await client.from('table_types').select().eq('venue_id', venue.id).order('name').throwOnError()
  return (
    <ListPage
      title="Tables"
      intro="No tables yet. Add each kind of table you own."
      about="The tables you own, and how many of each."
      icon="table"
      add="Add table"
      base={`/venue/${slug}/tables`}
      rows={data.map((table) => {
        const size =
          table.shape === 'round'
            ? `Round, ${mmToMetres(table.width_mm)} m`
            : `Rectangular, ${mmToMetres(table.width_mm)} × ${mmToMetres(table.length_mm)} m`
        return { id: table.id, name: table.name, detail: `${size} · seats ${table.seats} · you own ${table.quantity_owned}` }
      })}
    />
  )
}
