import {
  canManage,
  costColumns,
  countdown,
  dateInZone,
  formatPlainDate,
  formatRand,
  venueDashboard,
  weddingSupplyColumns,
  type Attention,
} from '@repo/core'
import Link from 'next/link'
import { z } from 'zod'
import { venuePage } from '../../../lib/venue-page'
import { Card } from '../../ui'
import { Availability } from './availability'
import { RefreshOften } from './weddings/[id]/refresh-often'

/** Longer lists are on the weddings page. */
const most = 5

export default async function DashboardPage({ params, searchParams }: PageProps<'/venue/[slug]'>) {
  const { slug } = await params
  const { client, venue, role } = await venuePage(slug)
  const [{ data }, usual] = await Promise.all([
    client
      .from('weddings')
      .select(
        `id, couple_names, wedding_date, status, room_id, menu_id, wedding_members (user_id), invitations (id),
        wedding_costs (${costColumns}), wedding_supplies (${weddingSupplyColumns}),
        households (guests (count)), layout_tables (count)`,
      )
      .eq('venue_id', venue.id)
      .is('invitations.accepted_at', null)
      .is('invitations.revoked_at', null)
      .eq('households.guests.rsvp', 'attending')
      // Supplies follow reception guests.
      .neq('households.invited_to', 'ceremony')
      .throwOnError(),
    client.from('supply_items').select('id', { count: 'exact', head: true }).eq('venue_id', venue.id).throwOnError(),
  ])
  const today = dateInZone(new Date(), venue.time_zone)
  const board = venueDashboard(
    data.map((wedding) => ({
      id: wedding.id,
      coupleNames: wedding.couple_names,
      date: wedding.wedding_date,
      finalised: wedding.status === 'finalised',
      hasRoom: wedding.room_id !== null,
      hasMenu: wedding.menu_id !== null,
      coupleInvited: wedding.wedding_members.length > 0 || wedding.invitations.length > 0,
      costs: wedding.wedding_costs,
      supplies: wedding.wedding_supplies,
      counts: {
        guests: wedding.households.reduce((sum, { guests }) => sum + (guests[0]?.count ?? 0), 0),
        tables: wedding.layout_tables[0]?.count ?? 0,
      },
    })),
    today,
    (usual.count ?? 0) > 0,
  )
  const asked = z.iso.date().safeParse((await searchParams).date)
  const next = board.upcoming.slice(0, most)
  const replies = await readReplies(next.map((wedding) => wedding.id))
  const base = `/venue/${slug}/weddings`

  /** Reads only the replies, without names or dietary answers. */
  async function readReplies(ids: string[]) {
    const { data: households } = await client
      .from('households')
      .select('wedding_id, guests (rsvp)')
      .eq('venue_id', venue.id)
      .in('wedding_id', ids)
      .throwOnError()
    return new Map(
      ids.map((id) => {
        const guests = households.filter((household) => household.wedding_id === id).flatMap(({ guests }) => guests)
        const count = (rsvp: string) => guests.filter((guest) => guest.rsvp === rsvp).length
        return [id, { total: guests.length, coming: count('attending'), waiting: count('pending') }]
      }),
    )
  }

  const availability = (
    <Availability
      client={client}
      venueId={venue.id}
      date={asked.success ? asked.data : today}
      admin={canManage(role, 'setup') ? `/venue/${slug}/admin` : null}
    />
  )

  return (
    <>
      <RefreshOften />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl break-words">Dashboard</h1>
        <Link href={`${base}/new`} className="rounded-lg bg-primary px-4 py-3 font-medium text-on-primary">
          Create wedding
        </Link>
      </div>
      {data.length === 0 ? (
        <>
          <Card>
          <p>No weddings yet. Add your rooms, tables and menus first, then create a wedding and invite the couple.</p>
        </Card>
          {availability}
        </>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Figure label="Upcoming weddings" value={String(board.upcoming.length)} />
            <Figure label="Final numbers in" value={`${board.finalised} of ${board.upcoming.length}`} />
            <Figure label="Still owed to you" value={formatRand(board.owed)} />
            <Figure label="Late" value={formatRand(board.late)} alarm={board.late > 0} />
          </dl>
          {availability}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="text-lg font-semibold">Needs attention</h2>
              {board.attention.length === 0 && <p>Nothing needs your attention.</p>}
              <ul className="flex flex-col gap-3" aria-label="Needs attention">
                {board.attention.slice(0, most).map((wedding) => (
                  <li key={wedding.id} className="border-t border-line pt-3">
                    <p className="font-medium break-words">{wedding.coupleNames}</p>
                    <ul>
                      {wedding.attention.map((item) => {
                        const { text, path } = describe(item)
                        return (
                          <li key={item.kind}>
                            <Link
                              href={`${base}/${wedding.id}${path}`}
                              className="inline-block py-1 underline"
                              aria-label={`${text}: ${wedding.coupleNames}`}
                            >
                              {text}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
              {board.attention.length > most && <p>And {board.attention.length - most} more weddings.</p>}
            </Card>
            <Card>
              <h2 className="text-lg font-semibold">Next weddings</h2>
              {next.length === 0 && <p>No upcoming weddings.</p>}
              <ul className="flex flex-col gap-3" aria-label="Next weddings">
                {next.map((wedding) => {
                  const { total, coming, waiting } = replies.get(wedding.id)!
                  return (
                    <li key={wedding.id} className="flex flex-col gap-1 border-t border-line pt-3">
                      <Link href={`${base}/${wedding.id}`} className="self-start py-1 font-medium break-words underline">
                        {wedding.coupleNames}
                      </Link>
                      <p className="text-sm">
                        {formatPlainDate(wedding.date)} · {countdown(wedding.date, today)}
                        {wedding.finalised && ' · Final numbers are in'}
                      </p>
                      {total === 0 ? (
                        <p className="text-sm text-muted">No guests yet</p>
                      ) : (
                        <>
                          <Meter part={total - waiting} whole={total} />
                          <p className="text-sm text-muted">
                            {total - waiting} of {total} replied, {coming} coming
                          </p>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
              <Link href={base} className="self-start py-2 underline">
                All weddings
              </Link>
            </Card>
          </div>
        </>
      )}
    </>
  )
}

function describe(item: Attention): { text: string; path: string } {
  switch (item.kind) {
    case 'late-costs':
      return { text: `${formatRand(item.amount)} late`, path: '/costs' }
    case 'late-supplies':
      return { text: `${item.count} ${item.count === 1 ? 'supply' : 'supplies'} late to order`, path: '/supplies' }
    case 'short-supplies':
      return { text: `Too few ordered of ${item.count} ${item.count === 1 ? 'supply' : 'supplies'}`, path: '/supplies' }
    case 'no-supplies':
      return { text: 'No supply list yet', path: '/supplies' }
    case 'final-numbers':
      return {
        text: `Final numbers not in, ${item.days === 0 ? 'and it’s today' : item.days === 1 ? '1 day left' : `${item.days} days left`}`,
        path: '',
      }
    case 'no-couple':
      return { text: 'Couple not invited yet', path: '' }
    case 'no-room':
      return { text: 'No room chosen', path: '' }
    case 'no-menu':
      return { text: 'No menu chosen', path: '' }
  }
}

function Figure({ label, value, alarm }: { label: string; value: string; alarm?: boolean }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1 rounded-lg bg-surface p-4">
      <dt className="text-sm">{label}</dt>
      <dd className={`text-xl font-semibold sm:text-2xl ${alarm ? 'text-error' : ''}`}>{value}</dd>
    </div>
  )
}

/** Only a picture of the words beside it. */
function Meter({ part, whole }: { part: number; whole: number }) {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-primary" style={{ width: `${(part / whole) * 100}%` }} />
    </div>
  )
}
