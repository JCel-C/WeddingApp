import type { CSSProperties, ReactNode } from 'react'
import type { Metadata } from 'next'
import { defaultTokens } from '@repo/brand'
import { productName } from '@repo/core'
import './globals.css'

export const metadata: Metadata = { title: productName }

const brandStyle = {
  '--brand-background': defaultTokens.background,
  '--brand-surface': defaultTokens.surface,
  '--brand-text': defaultTokens.text,
  '--brand-muted': defaultTokens.mutedText,
  '--brand-error': defaultTokens.error,
} as CSSProperties

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={brandStyle}>
      <body className="bg-background text-text">{children}</body>
    </html>
  )
}
