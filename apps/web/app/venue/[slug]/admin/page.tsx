import type { IconName } from '@repo/brand'
import { formatMoment } from '@repo/core'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { venuePage } from '../../../../lib/venue-page'
import { Icon } from '../../../icon-mark'
import { LinkButton, PageHead, Panel } from '../console'

/** Everything that an admin sets up, with what is there now. */
export default async function AdminPage({ params }: PageProps<'/venue/[slug]/admin'>) {
  const { slug } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const [rooms, tables, menus, supplies, live, members] = await Promise.all([
    client.from('rooms').select('id, name, max_seated_guests').eq('venue_id', venue.id).order('name').throwOnError(),
    client
      .from('table_types')
      .select('id, name, seats, quantity_owned')
      .eq('venue_id', venue.id)
      .order('name')
      .throwOnError(),
    client.from('menus').select('id, name').eq('venue_id', venue.id).order('name').throwOnError(),
    client.from('supply_items').select('id', { count: 'exact', head: true }).eq('venue_id', venue.id).throwOnError(),
    client.from('venue_details').select('published_at').eq('venue_id', venue.id).maybeSingle().throwOnError(),
    client.from('venue_members').select('role').eq('venue_id', venue.id).throwOnError(),
  ])
  const base = `/venue/${slug}`
  const owned = tables.data.reduce((sum, table) => sum + table.quantity_owned, 0)
  const seats = tables.data.reduce((sum, table) => sum + table.quantity_owned * table.seats, 0)
  const admins = members.data.filter((member) => member.role === 'admin').length

  return (
    <>
      <PageHead title="Admin">Set up what your venue has. Couples plan with these rooms, tables and menus.</PageHead>
      <div className="gap-6 *:mb-6 *:break-inside-avoid md:columns-2">
        <Section title="Venue details" icon="venue" add={{ href: `${base}/details`, label: 'Update venue details' }}>
          <p>Your address, contact details, parking, house rules and more, for couples and guests.</p>
          <p className="text-sm">
            {live.data
              ? `Published on ${formatMoment(live.data.published_at, venue.time_zone)}.`
              : 'Not published yet.'}
          </p>
        </Section>
        <Section title="Rooms" icon="room" add={{ href: `${base}/rooms/new`, label: 'Add room' }}>
          <Records
            empty="No rooms yet."
            rows={rooms.data.map((room) => ({
              href: `${base}/rooms/${room.id}`,
              name: room.name,
              detail: `Seats up to ${room.max_seated_guests}`,
            }))}
          />
        </Section>
        <Section title="Tables" icon="table" add={{ href: `${base}/tables/new`, label: 'Add table' }}>
          {owned > 0 && (
            <p>
              {owned} {owned === 1 ? 'table' : 'tables'}, with {seats} seats in total.
            </p>
          )}
          <Records
            empty="No tables yet."
            rows={tables.data.map((table) => ({
              href: `${base}/tables/${table.id}`,
              name: table.name,
              detail: `You own ${table.quantity_owned}, ${table.seats} seats each`,
            }))}
          />
        </Section>
        <Section title="Menus" icon="dishes" add={{ href: `${base}/menus/new`, label: 'Add menu' }}>
          <Records
            empty="No menus yet."
            rows={menus.data.map((menu) => ({ href: `${base}/menus/${menu.id}`, name: menu.name }))}
          />
        </Section>
        <Section title="Supplies" icon="supplies" add={{ href: `${base}/supplies`, label: 'Usual supplies' }}>
          <p>
            {supplies.count ? `${supplies.count} on your usual list.` : 'No supplies yet.'} Every new wedding starts
            with a copy of this list. Couples don’t see it.
          </p>
        </Section>
        <Section title="Brand" icon="brand" add={{ href: `${base}/brand`, label: 'Change logo and colours' }}>
          <p>What couples and guests see.</p>
        </Section>
        <Section title="Team" icon="people" add={{ href: `${base}/team`, label: 'Manage people' }}>
          <p>
            {admins} {admins === 1 ? 'admin' : 'admins'}, {members.data.length - admins} staff. Staff run weddings, but
            only admins can open this part.
          </p>
        </Section>
      </div>
    </>
  )
}

function Section(props: { title: string; icon: IconName; add: { href: string; label: string }; children: ReactNode }) {
  return (
    <Panel title={props.title} icon={props.icon}>
      {props.children}
      <LinkButton href={props.add.href} quiet>
        {props.add.label}
      </LinkButton>
    </Panel>
  )
}

function Records({ rows, empty }: { rows: { href: string; name: string; detail?: string }[]; empty: string }) {
  if (rows.length === 0) return <p>{empty}</p>
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((row) => (
        <li key={row.href} className="relative flex min-h-12 items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            {/* The whole row opens it, and the link is still called only by its name. */}
            <Link href={row.href} className="font-semibold break-words after:absolute after:inset-0 hover:underline">
              {row.name}
            </Link>
            {row.detail && <span className="block text-sm text-muted">{row.detail}</span>}
          </div>
          <Icon name="next" className="size-4.5 text-muted" />
        </li>
      ))}
    </ul>
  )
}
