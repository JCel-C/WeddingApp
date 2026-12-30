import type { CSSProperties } from 'react'
import type { DesignTokens, FontName } from '@repo/brand'

const fonts: Record<FontName, string> = {
  system: 'system-ui, sans-serif',
  // Stands in for Avenir, which needs a paid licence.
  house: "'Nunito Sans Variable', system-ui, sans-serif",
  playfair: "'Playfair Display Variable', Georgia, serif",
  lora: "'Lora Variable', Georgia, serif",
  montserrat: "'Montserrat Variable', system-ui, sans-serif",
}

/** Everything inside an element with this style takes the look of these tokens. */
export function brandStyle(tokens: DesignTokens): CSSProperties {
  // The house look has light, widely spaced capitals for its titles.
  const house = tokens.font === 'house'
  return {
    '--brand-background': tokens.background,
    '--brand-surface': tokens.surface,
    '--brand-text': tokens.text,
    '--brand-muted': tokens.mutedText,
    '--brand-line': tokens.line,
    '--brand-control': tokens.control,
    '--brand-tint': tokens.tint,
    '--brand-link': tokens.link,
    '--brand-title-weight': house ? '300' : '600',
    '--brand-title-spacing': house ? '0.12em' : 'normal',
    '--brand-title-case': house ? 'uppercase' : 'none',
    '--brand-error': tokens.error,
    '--brand-primary': tokens.primary,
    '--brand-on-primary': tokens.onPrimary,
    '--brand-accent': tokens.accent,
    '--brand-on-accent': tokens.onAccent,
    '--brand-primary-text': tokens.primaryText,
    fontFamily: fonts[tokens.font],
  } as CSSProperties
}
