import { z } from 'zod'
import { contrastRatio, minimumContrast, readableTextOn } from './contrast'

export * from './contrast'
export * from './icons'

/** The fixed list of fonts a venue can choose. The database has the same list. */
export const fontNames = ['system', 'playfair', 'lora', 'montserrat'] as const
export type VenueFont = (typeof fontNames)[number]
/** "house" is the app's own font. Venues can't choose it. */
export type FontName = VenueFont | 'house'

export const fontLabels: Record<VenueFont, string> = {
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
  /** Quiet dividers. Never the only sign of where a control is. */
  line: string
  /** The edge of a field or an option. It stands out enough to find the control. */
  control: string
  /** A light wash of the main colour, behind icons and quiet buttons. */
  tint: string
  error: string
  /** Fills buttons. Text on it uses onPrimary. */
  primary: string
  onPrimary: string
  /** Fills small highlights. Text on it uses onAccent. */
  accent: string
  onAccent: string
  /** Headings and links on the background or surface. */
  primaryText: string
  link: string
  font: FontName
}

/**
 * The look of Nodes & Notions, who make the app: "Option 1" of their brand
 * guide. For the venue console, and wherever no venue is known yet.
 */
export const houseTokens: DesignTokens = {
  background: '#fafaf8',
  surface: '#ffffff',
  text: '#24262b',
  // Charcoal, lightened. The guide has no grey that is dark enough for text.
  mutedText: '#565a63',
  line: '#e3e7ec',
  control: '#868c95',
  tint: '#eaeef5',
  error: '#a11a1a',
  primary: '#152241',
  onPrimary: '#ffffff',
  accent: '#24262b',
  onAccent: '#ffffff',
  primaryText: '#152241',
  // The guide asks to use teal sparingly.
  link: '#156082',
  font: 'house',
}

/** What a venue's own colours sit on. It holds nothing of the house look. */
export const neutralTokens: DesignTokens = {
  background: '#f7f5f2',
  surface: '#ffffff',
  text: '#1f1d1a',
  mutedText: '#5c5750',
  line: '#e6e1da',
  control: '#8c857c',
  tint: '#efebe5',
  error: '#a11a1a',
  primary: '#1f1d1a',
  onPrimary: '#ffffff',
  accent: '#5c5750',
  onAccent: '#ffffff',
  primaryText: '#1f1d1a',
  link: '#1f1d1a',
  font: 'system',
}

export interface BrandColours {
  primaryColour: string
  accentColour: string
  font: string
}

/** One colour laid over another, where 1 is all of the first. */
function mix(over: string, under: string, part: number): string {
  const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16)
  return `#${[1, 3, 5]
    .map((at) => Math.round(channel(over, at) * part + channel(under, at) * (1 - part)).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Turns a venue's settings into tokens whose text is always readable. */
export function brandTokens({ primaryColour, accentColour, font }: BrandColours): DesignTokens {
  const { background, surface, text } = neutralTokens
  const readableAsText = [background, surface].every((on) => contrastRatio(primaryColour, on) >= minimumContrast)
  const primaryText = readableAsText ? primaryColour : text
  // As strong as it can be while text on it stays readable.
  const tint = [0.1, 0.07, 0.04]
    .map((part) => mix(primaryColour, surface, part))
    .find((on) => [primaryText, neutralTokens.mutedText].every((ink) => contrastRatio(ink, on) >= minimumContrast))
  return {
    ...neutralTokens,
    tint: tint ?? background,
    primary: primaryColour,
    onPrimary: readableTextOn(primaryColour),
    accent: accentColour,
    onAccent: readableTextOn(accentColour),
    primaryText,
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
