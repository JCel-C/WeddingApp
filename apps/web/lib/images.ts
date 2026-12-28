export const venueAssets = 'venue-assets'
export const maximumImageBytes = 8 * 1024 * 1024

/** Where anyone can load a venue's logo or cover photo. */
export function assetUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${venueAssets}/${path}`
}
