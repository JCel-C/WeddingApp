import { describe, expect, test } from 'vitest'
import { brandTokens, contrastRatio, houseTokens, minimumContrast, neutralTokens, readableTextOn } from './index'

const looks = { house: houseTokens, neutral: neutralTokens }

test.each(Object.entries(looks))('the %s look has valid, readable colours', (_name, look) => {
  const { background, surface, text, mutedText, error, primary, onPrimary, accent, onAccent, primaryText, link, control, tint } = look
  const values = Object.entries(look).flatMap(([name, value]) => (name === 'font' ? [] : [value]))
  expect(values).toHaveLength(14)
  for (const value of values) expect(value).toMatch(/^#[0-9a-f]{6}$/)
  for (const on of [background, surface]) expect(contrastRatio(control, on)).toBeGreaterThanOrEqual(3)
  for (const on of [background, surface, tint]) {
    for (const ink of [text, mutedText, error, link, primaryText]) expect(contrastRatio(ink, on)).toBeGreaterThanOrEqual(minimumContrast)
  }
  expect(contrastRatio(onPrimary, primary)).toBeGreaterThanOrEqual(minimumContrast)
  expect(contrastRatio(onAccent, accent)).toBeGreaterThanOrEqual(minimumContrast)
})

test('the default font for venues is one every device has', () => {
  expect(neutralTokens.font).toBe('system')
})

test('a venue’s look takes nothing from the house look', () => {
  const venue = brandTokens({ primaryColour: '#7a2e3a', accentColour: '#c9a227', font: 'system' })
  const { background, text, mutedText, line, primary, accent, link, font } = houseTokens
  for (const value of [background, text, mutedText, line, primary, accent, link, font]) {
    expect(Object.values(venue)).not.toContain(value)
  }
  // Nor can a venue pick the house font.
  expect(brandTokens({ primaryColour: '#000000', accentColour: '#000000', font: 'house' }).font).toBe('system')
})

test('contrast matches the WCAG reference values', () => {
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
  expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  expect(contrastRatio('#abcdef', '#abcdef')).toBe(1)
})

describe('readable text', () => {
  // Every combination of 16 steps per channel: 4,096 colours.
  const steps = Array.from({ length: 16 }, (_, step) => (step * 17).toString(16).padStart(2, '0'))
  const all = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)))

  test('is found for every brand colour', () => {
    for (const primaryColour of all) {
      const tokens = brandTokens({ primaryColour, accentColour: primaryColour, font: 'lora' })
      const pairs = [
        [tokens.onPrimary, tokens.primary],
        [tokens.onAccent, tokens.accent],
        [tokens.primaryText, tokens.background],
        [tokens.primaryText, tokens.surface],
        [tokens.primaryText, tokens.tint],
        [tokens.text, tokens.tint],
        [tokens.mutedText, tokens.tint],
      ] as const
      for (const [text, on] of pairs) {
        if (contrastRatio(text, on) < minimumContrast) throw new Error(`${text} on ${on} is hard to read`)
      }
    }
  })

  test('is white on a dark colour and dark on a pale one', () => {
    expect(readableTextOn('#7a2e3a')).toBe('#ffffff')
    expect(readableTextOn('#ffe066')).toBe('#1f1d1a')
  })

  test('a pale brand colour is not used for headings', () => {
    expect(brandTokens({ primaryColour: '#ffe066', accentColour: '#000000', font: 'system' }).primaryText).toBe(
      neutralTokens.text,
    )
  })
})

test('an unknown font falls back to the plain one', () => {
  expect(brandTokens({ primaryColour: '#000000', accentColour: '#000000', font: 'comic' }).font).toBe('system')
})
