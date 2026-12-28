import type { NextConfig } from 'next'

const config: NextConfig = {
  // These workspace packages are plain TypeScript source.
  transpilePackages: ['@repo/brand', '@repo/core'],
  // Project instructions live in CLAUDE.md, so don't generate an AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
