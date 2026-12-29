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
          { href: '/admin', label: 'Overview' },
          { href: '/details', label: 'Venue details' },
          { href: '/rooms', label: 'Rooms' },
          { href: '/tables', label: 'Tables' },
          { href: '/menus', label: 'Menus' },
          { href: '/supplies', label: 'Supplies' },
        ]
      : []),
    ...(canManage(role, 'branding') ? [{ href: '/brand', label: 'Brand' }] : []),
    ...(canManage(role, 'team') ? [{ href: '/team', label: 'Team' }] : []),
  ].map(({ href, label }) => ({ label, href: home + href }))

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6 print:block print:max-w-none print:p-0">
      <header className="flex flex-col gap-3 border-b border-line pb-3 print:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xl font-semibold">{venue.name}</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="break-all">
              {user.email}, {role === 'admin' ? 'venue admin' : 'staff'}
            </span>
            <SignOutButton />
          </div>
        </div>
        <VenueNav home={home} admin={admin} />
      </header>
      <main className="flex flex-col gap-4 print:block">{children}</main>
      <AboutLinks from="venue">
        <p className="py-3 text-muted">By {developerName}</p>
      </AboutLinks>
    </div>
  )
}
