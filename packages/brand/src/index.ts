/** Design tokens shared by web and mobile. */
export interface DesignTokens {
  background: string
  surface: string
  text: string
  mutedText: string
  error: string
}

/** Neutral look, used until a venue's own brand is loaded (Phase 2). */
export const defaultTokens: DesignTokens = {
  background: '#f7f5f2',
  surface: '#ffffff',
  text: '#1f1d1a',
  mutedText: '#5c5750',
  error: '#a11a1a',
}
