import { brandingSchema } from '@repo/brand'
import { dateInZone, dayParts, toInvitationCard, toVenueDetails } from '@repo/core'
import type { Metadata } from 'next'
import { toVenueBrand } from '../../../lib/venue-brand'
import { venuePage } from '../../../lib/venue-page'
import { Invitation } from '../../i/invitation'

export const metadata: Metadata = { title: 'Example invitation', robots: { index: false, follow: false } }

const card = toInvitationCard({
  message: 'We’d love you to celebrate with us.',
  start_time: '15:00',
  address: '',
  reception_time: '17:30',
  reception_address: '',
  dress_code: 'Garden formal',
  programme: [
    { time: '15:00', title: 'Ceremony' },
    { time: '16:00', title: 'Photos and drinks' },
    { time: '17:30', title: 'Dinner and dancing' },
  ],
  note: '',
})

/** The venue's invitation with an invented couple, for its admins. A look that isn't saved yet comes in the address. */
export default async function InvitationPreviewPage({ params, searchParams }: PageProps<'/invitation-preview/[slug]'>) {
  const { client, venue } = await venuePage((await params).slug, 'branding')
  const [brand, details] = await Promise.all([
    client.from('venue_branding').select().eq('venue_id', venue.id).single().throwOnError(),
    client.from('venue_details').select('details').eq('venue_id', venue.id).maybeSingle().throwOnError(),
  ])
  const asked = await searchParams
  const look = brandingSchema.safeParse(asked)
  const published = toVenueDetails(details.data?.details)
  const now = new Date()
  return (
    <main aria-label="Example invitation">
      <Invitation
        brand={{ ...toVenueBrand(venue.name, brand.data), ...look.data }}
        coupleNames="Zola & Kim"
        today={dateInZone(now, venue.time_zone)}
        date={dateInZone(new Date(now.getTime() + 100 * 86_400_000), venue.time_zone)}
        card={card}
        invitedTo="both"
        parts={dayParts(card, published, 'both')}
        venue={published}
        guests={['guest']}
        calendar={null}
        doors={asked.doors === '1'}
      >
        <h2 className="text-center text-3xl text-primary-text">This is an example</h2>
        <p className="text-center">Guests reply here. Each household sees its own names and dishes.</p>
      </Invitation>
    </main>
  )
}
