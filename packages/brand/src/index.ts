import { z } from 'zod'
import { contrastRatio, minimumContrast, readableTextOn } from './contrast'

export * from './contrast'

/** The fixed list of fonts a venue can choose. The database has the same list. */
export const fontNames = ['system', 'playfair', 'lora', 'montserrat'] as const
export type FontName = (typeof fontNames)[number]

export const fontLabels: Record<FontName, string> = {
  system: 'Plain',
  playfair: 'Playfair Display',
  lora: 'Lora',
  montserrat: 'Montserrat',
}

/** Design tokens shared by web and mobile. */
export interface DesignTokens {
  background: string
  surface: string
  text: string
  mutedText: string
  error: string
  /** Fills buttons. Text on it uses onPrimary. */
  primary: string
  onPrimary: string
  /** Fills small highlights. Text on it uses onAccent. */
  accent: string
  onAccent: string
  /** Headings and links on the background or surface. */
  primaryText: string
  font: FontName
}

/** Neutral look, used by the venue console and before a brand is known. */
export const defaultTokens: DesignTokens = {
  background: '#f7f5f2',
  surface: '#ffffff',
  text: '#1f1d1a',
  mutedText: '#5c5750',
  error: '#a11a1a',
  primary: '#1f1d1a',
  onPrimary: '#ffffff',
  accent: '#5c5750',
  onAccent: '#ffffff',
  primaryText: '#1f1d1a',
  font: 'system',
}

export interface BrandColours {
  primaryColour: string
  accentColour: string
  font: string
}

/** Turns a venue's settings into tokens whose text is always readable. */
export function brandTokens({ primaryColour, accentColour, font }: BrandColours): DesignTokens {
  const { background, surface, text } = defaultTokens
  const readableAsText = [background, surface].every((on) => contrastRatio(primaryColour, on) >= minimumContrast)
  return {
    ...defaultTokens,
    primary: primaryColour,
    onPrimary: readableTextOn(primaryColour),
    accent: accentColour,
    onAccent: readableTextOn(accentColour),
    primaryText: readableAsText ? primaryColour : text,
    font: fontNames.find((name) => name === font) ?? 'system',
  }
}

const colour = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/, 'Enter each colour as a code like #7a2e3a.')

export const brandingSchema = z.object({
  name: z.string().trim().min(1, 'Enter the venue’s name.').max(100, 'Use a shorter venue name.'),
  primaryColour: colour,
  accentColour: colour,
  font: z.enum(fontNames),
  welcomeText: z.string().trim().max(500, 'Keep the welcome text under 500 characters.'),
})
export type Branding = z.infer<typeof brandingSchema>
