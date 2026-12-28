import type { ReactNode } from 'react'
import { brandTokens, type BrandColours } from '@repo/brand'
import { brandStyle } from '../lib/brand-style'
import { assetUrl } from '../lib/images'

export interface VenueBrand extends BrandColours {
  name: string
  welcomeText: string
  logoPath: string | null
  coverPath: string | null
}

/** A page in a venue's look. The brand preview uses it too, so they always match. */
export function Branded({ brand, children }: { brand: VenueBrand; children: ReactNode }) {
  return (
    <div style={brandStyle(brandTokens(brand))} className="flex min-h-full flex-col bg-background text-text">
      {/* Plain images, because they are already sized for this when uploaded. */}
      {brand.coverPath && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(brand.coverPath)} alt="" className="h-48 w-full object-cover" />
      )}
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-6">
        {brand.logoPath && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(brand.logoPath)} alt="" className="max-h-24 max-w-48 self-start object-contain" />
        )}
        <h1 className="text-3xl font-semibold text-primary-text">{brand.name}</h1>
        {brand.welcomeText && <p className="whitespace-pre-line">{brand.welcomeText}</p>}
        {children}
      </div>
    </div>
  )
}
