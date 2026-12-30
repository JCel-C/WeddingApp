import { formatPlainDate } from '@repo/core'
import { venuePage } from '../../../../lib/venue-page'
import { DayMark, Pill } from '../console'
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
      about="Every wedding at your venue, by date."
      icon="calendar"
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
          mark: <DayMark date={wedding.wedding_date} />,
          detail: `${formatPlainDate(wedding.wedding_date)} · ${wedding.rooms?.name ?? 'No room yet'}`,
          states: (
            <>
              <Pill>{couple}</Pill>
              {wedding.status === 'finalised' && <Pill tone="strong">Final numbers are in</Pill>}
            </>
          ),
        }
      })}
    />
  )
}
