import { formatPlainDate } from '@repo/core'
import { venuePage } from '../../../../lib/venue-page'
import { ListPage } from '../list-page'

export default async function WeddingsPage({ params }: PageProps<'/venue/[slug]/weddings'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug)
  const { data, error } = await client
    .from('weddings')
    .select('id, couple_names, wedding_date, status, rooms (name), wedding_members (user_id), invitations (id)')
    .eq('venue_id', venue.id)
    .is('invitations.accepted_at', null)
    .is('invitations.revoked_at', null)
    .order('wedding_date')
  if (error) throw new Error('Could not read the weddings')

  return (
    <ListPage
      title="Weddings"
      intro="No weddings yet. Add your rooms, tables and menus first, then create a wedding and invite the couple."
      add="Create wedding"
      base={`/venue/${slug}/weddings`}
      rows={data.map((wedding) => {
        const couple =
          wedding.wedding_members.length > 0
            ? 'Couple has joined'
            : wedding.invitations.length > 0
              ? 'Couple invited'
              : 'Couple not invited yet'
        return {
          id: wedding.id,
          name: wedding.couple_names,
          detail: [formatPlainDate(wedding.wedding_date), wedding.rooms?.name ?? 'No room yet', couple, ...(wedding.status === 'finalised' ? ['Final numbers are in'] : [])].join(' · '),
        }
      })}
    />
  )
}
