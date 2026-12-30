import type { Database } from '@repo/database/types'
import type { VenueBrand } from '../app/branded'

export type BrandingRow = Database['public']['Tables']['venue_branding']['Row']

export const toVenueBrand = (name: string, row: BrandingRow): VenueBrand => ({
  name,
  primaryColour: row.primary_colour,
  accentColour: row.accent_colour,
  font: row.font,
  welcomeText: row.welcome_text,
  logoPath: row.logo_path,
  coverPath: row.cover_photo_path,
  ceremonyPath: row.ceremony_photo_path,
  receptionPath: row.reception_photo_path,
})
