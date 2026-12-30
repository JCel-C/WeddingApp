import { fontNames } from '@repo/brand'
import { venuePage } from '../../../../lib/venue-page'
import { PageHead } from '../console'
import { BrandForm } from './brand-form'

export default async function BrandPage({ params }: PageProps<'/venue/[slug]/brand'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'branding')
  const { data } = await client.from('venue_branding').select().eq('venue_id', venue.id).single().throwOnError()
  return (
    <>
      <PageHead title="Brand">
        Couples and guests see this look. Changes show in the preview at once, and to everyone when you save.
      </PageHead>
      <BrandForm
        venueId={venue.id}
        saved={{
          name: venue.name,
          primaryColour: data.primary_colour,
          accentColour: data.accent_colour,
          font: fontNames.find((font) => font === data.font) ?? 'system',
          welcomeText: data.welcome_text,
        }}
        slug={slug}
        photos={{
          logoPath: data.logo_path,
          coverPath: data.cover_photo_path,
          ceremonyPath: data.ceremony_photo_path,
          receptionPath: data.reception_photo_path,
        }}
      />
    </>
  )
}
