import { brandTokens } from '@repo/brand'
import { formatMoment, hasVenueDetails, sameVenueDetails, toVenueDetails } from '@repo/core'
import { brandStyle } from '../../../../lib/brand-style'
import { venuePage } from '../../../../lib/venue-page'
import { VenueAbout } from '../../../i/venue-about'
import { Card } from '../../../ui'
import { DetailsForm, PublishButton } from './details-form'

/** What the venue tells its couples and their guests: a draft, how it will look, and publishing it. */
export default async function VenueDetailsPage({ params }: PageProps<'/venue/[slug]/details'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const [brand, draft, live] = await Promise.all([
    client.from('venue_branding').select('primary_colour, accent_colour, font').eq('venue_id', venue.id).single().throwOnError(),
    client.from('venue_drafts').select('details, version').eq('venue_id', venue.id).maybeSingle().throwOnError(),
    client.from('venue_details').select('details, published_at').eq('venue_id', venue.id).maybeSingle().throwOnError(),
  ])
  const details = toVenueDetails(draft.data?.details)
  const waiting = draft.data !== null && !sameVenueDetails(details, toVenueDetails(live.data?.details))
  const url = `/api/venues/${venue.id}/details`

  return (
    <>
      <h1 className="text-2xl break-words">Venue details</h1>
      <p>
        Your couples see these in their app, and their guests on the invitation. Fill in only what you need. Saving keeps a
        draft, and only Publish shows it to anyone.
      </p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold">1. Write</h2>
          <DetailsForm url={url} version={draft.data?.version ?? 0} saved={details} />
        </Card>
        <Card>
          <h2 className="text-lg font-semibold">2. Check and publish</h2>
          <p role="status">
            {live.data ? `Published on ${formatMoment(live.data.published_at, venue.time_zone)}.` : 'Not published yet.'}
            {waiting && <strong> Your saved changes aren’t published yet.</strong>}
          </p>
          {waiting && <PublishButton url={url} version={draft.data!.version} />}
          <p className="text-sm text-muted">This is what you last saved, as guests will see it.</p>
          <section
            aria-label="Preview"
            style={brandStyle(
              brandTokens({
                primaryColour: brand.data.primary_colour,
                accentColour: brand.data.accent_colour,
                font: brand.data.font,
              }),
            )}
            className="rounded-2xl border border-muted bg-surface px-5 py-10 text-text"
          >
            {hasVenueDetails(details) ? (
              <VenueAbout name={venue.name} details={details} address={details.address} />
            ) : (
              <p className="text-center">Nothing to show yet.</p>
            )}
          </section>
        </Card>
      </div>
    </>
  )
}
