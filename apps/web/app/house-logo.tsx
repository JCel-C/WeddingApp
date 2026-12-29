import { developerName } from '@repo/core'

/** For the app's own pages only. Branded pages show the venue's logo. */
export function HouseLogo() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/logo.svg" alt={developerName} width={185} height={81} className="mb-6 self-start" />
}
