import { fontNames } from '@repo/brand'
import { venuePage } from '../../../../lib/venue-page'
import { BrandForm } from './brand-form'

export default async function BrandPage({ params }: PageProps<'/venue/[slug]/brand'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'branding')
  const { data } = await client.from('venue_branding').select().eq('venue_id', venue.id).single().throwOnError()
  return (
    <>
      <h1 className="text-2xl font-semibold">Brand</h1>
      <p>Couples and guests see this look. Changes show in the preview at once, and to everyone when you save.</p>
      <BrandForm
        venueId={venue.id}
        saved={{
          name: venue.name,
          primaryColour: data.primary_colour,
          accentColour: data.accent_colour,
          font: fontNames.find((font) => font === data.font) ?? 'system',
          welcomeText: data.welcome_text,
        }}
        logoPath={data.logo_path}
        coverPath={data.cover_photo_path}
      />
    </>
  )
}
