import { mmToMetres } from '@repo/core'
import { venuePage } from '../../../../lib/venue-page'
import { ListPage } from '../list-page'

export default async function RoomsPage({ params }: PageProps<'/venue/[slug]/rooms'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const { data } = await client.from('rooms').select().eq('venue_id', venue.id).order('name').throwOnError()
  return (
    <ListPage
      title="Rooms"
      intro="No rooms yet. Add the rooms where guests are seated."
      about="Where couples place their tables, drawn to scale."
      icon="room"
      add="Add room"
      base={`/venue/${slug}/rooms`}
      rows={data.map((room) => ({
        id: room.id,
        name: room.name,
        detail: `${mmToMetres(room.width_mm)} × ${mmToMetres(room.length_mm)} m · seats up to ${room.max_seated_guests}`,
      }))}
    />
  )
}
