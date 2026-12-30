import { canManage, developerName } from '@repo/core'
import { venuePage } from '../../../lib/venue-page'
import { AboutLinks } from '../../about-links'
import { SignOutButton } from '../../sign-out-button'
import { VenueNav } from './venue-nav'

export default async function VenueLayout({ params, children }: LayoutProps<'/venue/[slug]'>) {
  const { slug } = await params
  const { venue, role, user } = await venuePage(slug)
  const home = `/venue/${slug}`
  const admin = [
    ...(canManage(role, 'setup')
      ? [
          { href: '/admin', label: 'Overview', icon: 'checklist' as const },
          { href: '/details', label: 'Venue details', icon: 'venue' as const },
          { href: '/rooms', label: 'Rooms', icon: 'room' as const },
          { href: '/tables', label: 'Tables', icon: 'table' as const },
          { href: '/menus', label: 'Menus', icon: 'dishes' as const },
          { href: '/supplies', label: 'Supplies', icon: 'supplies' as const },
        ]
      : []),
    ...(canManage(role, 'branding') ? [{ href: '/brand', label: 'Brand', icon: 'brand' as const }] : []),
    ...(canManage(role, 'team') ? [{ href: '/team', label: 'Team', icon: 'people' as const }] : []),
  ].map((item) => ({ ...item, href: home + item.href }))

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)] print:block print:min-h-0">
      <header className="flex flex-col gap-4 border-b border-line bg-surface px-4 pt-4 pb-3 lg:sticky lg:top-0 lg:h-dvh lg:gap-8 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-5 print:hidden">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary font-semibold text-on-primary">
            {venue.name.slice(0, 1).toUpperCase()}
          </span>
          <p className="min-w-0 text-lg leading-tight font-semibold break-words">{venue.name}</p>
        </div>
        <VenueNav home={home} admin={admin} />
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm lg:mt-auto lg:flex-col lg:items-start lg:border-t lg:border-line lg:pt-4">
          <span className="min-w-0 break-all text-muted">
            {user.email}, <span className="whitespace-nowrap">{role === 'admin' ? 'venue admin' : 'staff'}</span>
          </span>
          <SignOutButton />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8 print:block print:max-w-none print:p-0">
        <main className="flex flex-1 flex-col gap-6 print:block">{children}</main>
        <AboutLinks from="venue">
          <p className="py-3 text-muted">By {developerName}</p>
        </AboutLinks>
      </div>
    </div>
  )
}
