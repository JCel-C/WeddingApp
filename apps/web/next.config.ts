import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'

/** During development, lets a phone on the same Wi-Fi open guest links on this computer. */
const thisComputer = Object.values(networkInterfaces()).flatMap((all) => (all ?? []).map(({ address }) => address))

const config: NextConfig = {
  // The feedback copy is built beside the normal one. See scripts/feedback.mjs.
  distDir: process.env.WEB_BUILD_DIR || '.next',
  // These workspace packages are plain TypeScript source.
  transpilePackages: ['@repo/brand', '@repo/core'],
  // Project instructions live in CLAUDE.md, so don't generate an AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  allowedDevOrigins: thisComputer,
  // Pictures come from our own address, so they load wherever the page does.
  rewrites: async () => [
    {
      source: '/venue-assets/:path*',
      destination: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-assets/:path*`,
    },
  ],
  // Guest links are private, so keep them out of search, other sites and shared caches.
  headers: async () => [
    {
      source: '/i/:path*',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Cache-Control', value: 'private, no-store' },
      ],
    },
  ],
}

export default config
