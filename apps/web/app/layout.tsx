import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { defaultTokens } from '@repo/brand'
import { productName } from '@repo/core'
import { brandStyle } from '../lib/brand-style'
import './globals.css'

export const metadata: Metadata = { title: productName }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={brandStyle(defaultTokens)}>
      <body className="bg-background text-text">{children}</body>
    </html>
  )
}
