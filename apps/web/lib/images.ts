export const venueAssets = 'venue-assets'
export const maximumImageBytes = 8 * 1024 * 1024

/** Where anyone can load a venue's logo or cover photo. next.config.ts fetches it from storage. */
export function assetUrl(path: string): string {
  return `/${venueAssets}/${path}`
}
