/** WCAG AA for normal text. */
export const minimumContrast = 4.5

const ink = '#1f1d1a'
const white = '#ffffff'
const black = '#000000'

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** From 1 (the same) to 21 (black on white). Colours are six-digit hex. */
export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (lighter + 0.05) / (darker + 0.05)
}

/** White if it is readable, then the usual ink, then black, which always is. */
export function readableTextOn(background: string): string {
  return [white, ink].find((text) => contrastRatio(text, background) >= minimumContrast) ?? black
}
