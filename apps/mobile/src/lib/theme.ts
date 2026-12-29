import { houseTokens, type DesignTokens, type FontName } from '@repo/brand'
import { createContext, use } from 'react'
import type { TextStyle } from 'react-native'

const ThemeContext = createContext<DesignTokens>(houseTokens)
export const ThemeProvider = ThemeContext.Provider

/** The venue's look inside a wedding, and the look of the app's makers elsewhere. */
export const useTheme = () => use(ThemeContext)

// Android needs each weight of a custom font to have its own name.
const families: Record<Exclude<FontName, 'system'>, { regular: string; bold: string }> = {
  // Stands in for Avenir, which needs a paid licence.
  house: { regular: 'NunitoSans_400Regular', bold: 'NunitoSans_600SemiBold' },
  playfair: { regular: 'PlayfairDisplay_400Regular', bold: 'PlayfairDisplay_600SemiBold' },
  lora: { regular: 'Lora_400Regular', bold: 'Lora_600SemiBold' },
  montserrat: { regular: 'Montserrat_400Regular', bold: 'Montserrat_600SemiBold' },
}

export function fontStyle(font: FontName, weight: 'regular' | 'bold' = 'regular'): TextStyle {
  if (font === 'system') return { fontWeight: weight === 'bold' ? '600' : '400' }
  return { fontFamily: families[font][weight] }
}

/** The house look has light, widely spaced capitals for its titles. */
export function titleStyle(font: FontName, size: number): TextStyle | undefined {
  if (font !== 'house') return undefined
  return { fontFamily: 'NunitoSans_300Light', letterSpacing: size * 0.12, textTransform: 'uppercase' }
}
