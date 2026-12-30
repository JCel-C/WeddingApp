'use client'

import type { IconName } from '@repo/brand'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { Icon } from '../../icon-mark'

interface Item {
  href: string
  label: string
  icon: IconName
}

const item =
  'flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm font-semibold whitespace-nowrap hover:bg-tint aria-[current=page]:bg-primary aria-[current=page]:text-on-primary'
const part =
  'flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm whitespace-nowrap text-muted hover:bg-tint hover:text-text aria-[current=page]:bg-tint aria-[current=page]:font-semibold aria-[current=page]:text-primary-text'

/**
 * The main parts, and below them the parts of the admin area while it is open.
 * A column at the side on a wide screen, and rows that scroll sideways on a phone.
 */
export function VenueNav({ home, admin }: { home: string; admin: Item[] }) {
  const path = usePathname()
  const isAt = (href: string) => path === href || path.startsWith(`${href}/`)
  const row = useRef<HTMLElement>(null)
  // On a phone the open part may be further along the row.
  useEffect(() => {
    const open = row.current?.querySelector<HTMLElement>('[aria-current=page]')
    if (row.current && open) row.current.scrollLeft = open.offsetLeft - (row.current.clientWidth - open.clientWidth) / 2
  }, [path])
  const inAdmin = admin.some(({ href }) => isAt(href))
  const main = [
    { href: home, label: 'Dashboard', icon: 'home' as const, current: path === home },
    { href: `${home}/weddings`, label: 'Weddings', icon: 'calendar' as const, current: isAt(`${home}/weddings`) },
    ...(admin[0] ? [{ href: admin[0].href, label: 'Admin', icon: 'settings' as const, current: inAdmin }] : []),
  ]

  return (
    <div className="flex min-w-0 flex-col gap-1 lg:gap-2">
      <nav aria-label="Venue" className="flex gap-1 lg:flex-col">
        {main.map(({ href, label, icon, current }) => (
          <Link key={href} href={href} aria-current={current ? 'page' : undefined} className={`${item} max-lg:flex-1 max-lg:justify-center max-lg:gap-2`}>
            <Icon name={icon} className="size-5 max-[22rem]:hidden" />
            {label}
          </Link>
        ))}
      </nav>
      {inAdmin && (
        <nav ref={row} aria-label="Admin" className="relative flex gap-1 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 max-lg:py-1 lg:ml-5 lg:flex-col lg:border-l lg:border-line lg:pl-2">
          {admin.map(({ href, label, icon }) => (
            <Link key={href} href={href} aria-current={isAt(href) ? 'page' : undefined} className={`${part} max-lg:gap-2`}>
              <Icon name={icon} className="size-4.5" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}
