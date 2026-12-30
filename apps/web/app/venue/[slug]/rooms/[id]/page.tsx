import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { PageHead } from '../../console'
import { RoomForm } from './room-form'

export default async function RoomPage({ params }: PageProps<'/venue/[slug]/rooms/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  if (id === 'new') {
    return (
      <>
        <PageHead title="Add room" back={{ href: `/venue/${slug}/rooms`, label: 'Back to the list' }} />
        <RoomForm venueId={venue.id} slug={slug} />
      </>
    )
  }

  const { data: room } = await client
    .from('rooms')
    .select('*, room_obstacles (*)')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!room) notFound()
  return (
    <>
      <PageHead title={room.name} back={{ href: `/venue/${slug}/rooms`, label: 'Back to the list' }} />
      <RoomForm
        key={room.version}
        venueId={venue.id}
        slug={slug}
        id={room.id}
        version={room.version}
        room={{
          name: room.name,
          widthMm: room.width_mm,
          lengthMm: room.length_mm,
          maxSeatedGuests: room.max_seated_guests,
          obstacles: room.room_obstacles.map((obstacle) => ({
            label: obstacle.label,
            xMm: obstacle.x_mm,
            yMm: obstacle.y_mm,
            widthMm: obstacle.width_mm,
            lengthMm: obstacle.length_mm,
          })),
        }}
      />
      <DeleteButton
        url={`/api/venues/${venue.id}/rooms/${room.id}`}
        label="Delete room"
        then={`/venue/${slug}/rooms`}
      />
    </>
  )
}
