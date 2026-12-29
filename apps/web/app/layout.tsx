import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { houseTokens } from '@repo/brand'
import { productName } from '@repo/core'
import { brandStyle } from '../lib/brand-style'
import './globals.css'

export const metadata: Metadata = { title: productName, icons: '/brand/icon.svg' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={brandStyle(houseTokens)}>
      <body className="bg-background text-text">{children}</body>
    </html>
  )
}
