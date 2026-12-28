import { defaultTokens, type DesignTokens, type FontName } from '@repo/brand'
import { createContext, use } from 'react'
import type { TextStyle } from 'react-native'

const ThemeContext = createContext<DesignTokens>(defaultTokens)
export const ThemeProvider = ThemeContext.Provider

/** The venue's look inside a wedding, and the neutral look elsewhere. */
export const useTheme = () => use(ThemeContext)

// Android needs each weight of a custom font to have its own name.
const families: Record<Exclude<FontName, 'system'>, { regular: string; bold: string }> = {
  playfair: { regular: 'PlayfairDisplay_400Regular', bold: 'PlayfairDisplay_600SemiBold' },
  lora: { regular: 'Lora_400Regular', bold: 'Lora_600SemiBold' },
  montserrat: { regular: 'Montserrat_400Regular', bold: 'Montserrat_600SemiBold' },
}

export function fontStyle(font: FontName, weight: 'regular' | 'bold' = 'regular'): TextStyle {
  if (font === 'system') return { fontWeight: weight === 'bold' ? '600' : '400' }
  return { fontFamily: families[font][weight] }
}
