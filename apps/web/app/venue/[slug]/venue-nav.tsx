'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface Item {
  href: string
  label: string
}

/** The main parts, and below them the parts of the admin area while it is open. */
export function VenueNav({ home, admin }: { home: string; admin: Item[] }) {
  const path = usePathname()
  const isAt = (href: string) => path === href || path.startsWith(`${href}/`)
  const inAdmin = admin.some(({ href }) => isAt(href))
  const main = [
    { href: home, label: 'Dashboard', current: path === home },
    { href: `${home}/weddings`, label: 'Weddings', current: isAt(`${home}/weddings`) },
    ...(admin[0] ? [{ href: admin[0].href, label: 'Admin', current: inAdmin }] : []),
  ]

  return (
    <>
      <nav aria-label="Venue" className="flex flex-wrap gap-1">
        {main.map(({ href, label, current }) => (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className="rounded-lg px-3 py-2 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
          >
            {label}
          </Link>
        ))}
      </nav>
      {inAdmin && (
        <nav aria-label="Admin" className="flex flex-wrap gap-1">
          {admin.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isAt(href) ? 'page' : undefined}
              className="border-b-2 border-transparent px-3 py-2 aria-[current=page]:border-primary aria-[current=page]:font-semibold"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
    </>
  )
}
