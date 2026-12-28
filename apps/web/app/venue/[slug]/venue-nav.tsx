'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function VenueNav({ links, home }: { links: { href: string; label: string }[]; home: string }) {
  const path = usePathname()
  const isCurrent = (href: string) =>
    href === home ? path === home || path.startsWith(`${home}/weddings`) : path.startsWith(href)

  return (
    <nav aria-label="Venue" className="flex flex-wrap gap-1">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? 'page' : undefined}
          className="rounded-lg px-3 py-2 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
