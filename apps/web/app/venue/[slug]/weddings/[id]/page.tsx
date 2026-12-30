import { canManage, countdown, dateInZone, formatPlainDate } from '@repo/core'
import { notFound } from 'next/navigation'
import { readCosts } from '../../../../../lib/costs'
import { readSupplies } from '../../../../../lib/supplies'
import { emailsOf, venuePage } from '../../../../../lib/venue-page'
import { LinkButton, PageHead, Panel, Pill } from '../../console'
import { InviteForm } from '../../invite-form'
import { PendingInvitations } from '../../pending-invitations'
import { Totals } from './costs/totals'
import { SupplySummary } from './supplies/summary'
import { FinalVersions } from './final-versions'
import { LiveNumbers } from './live-numbers'
import { WeddingData } from './wedding-data'
import { WeddingForm } from './wedding-form'
import { WeddingPlan } from './wedding-plan'

export default async function WeddingPage({ params }: PageProps<'/venue/[slug]/weddings/[id]'>) {
  const { slug, id } = await params
  const { client, venue, role } = await venuePage(slug)
  const [rooms, menus] = await Promise.all([
    client.from('rooms').select('id, name').eq('venue_id', venue.id).order('name').throwOnError(),
    client.from('menus').select('id, name').eq('venue_id', venue.id).order('name').throwOnError(),
  ])
  const choices = { venueId: venue.id, slug, rooms: rooms.data, menus: menus.data }

  if (id === 'new') {
    return (
      <>
        <PageHead title="Create wedding" back={{ href: `/venue/${slug}/weddings`, label: 'Back to the list' }}>
          Start with the names and the date. You can choose the rest later.
        </PageHead>
        <Panel title="Details" icon="calendar">
          <WeddingForm {...choices} />
        </Panel>
      </>
    )
  }

  const { data: wedding } = await client
    .from('weddings')
    .select('*, wedding_members (user_id), invitations (id, email, role, expires_at)')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .is('invitations.accepted_at', null)
    .is('invitations.revoked_at', null)
    .maybeSingle()
  if (!wedding) notFound()
  const [emails, costs, supplies] = await Promise.all([
    emailsOf(wedding.wedding_members.map((member) => member.user_id)),
    readCosts(client, venue, wedding.id),
    readSupplies(client, venue, { id: wedding.id, date: wedding.wedding_date }),
  ])

  return (
    <>
      <PageHead title={wedding.couple_names} back={{ href: `/venue/${slug}/weddings`, label: 'Back to the list' }}>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>
            {formatPlainDate(wedding.wedding_date)} ·{' '}
            {countdown(wedding.wedding_date, dateInZone(new Date(), venue.time_zone))}
          </span>
          {wedding.status === 'finalised' ? <Pill tone="strong">Finalised</Pill> : <Pill>Open for changes</Pill>}
        </span>
      </PageHead>
      {/* What the kitchen and the setup need on the left, and running the wedding beside it. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Final numbers" icon="checklist">
            <FinalVersions
              client={client}
              venue={venue}
              base={`/venue/${slug}/weddings/${wedding.id}`}
              wedding={{ id: wedding.id, finalised: wedding.status === 'finalised' }}
            />
          </Panel>
          <Panel title="Live numbers" icon="people">
            <LiveNumbers weddingId={wedding.id} />
          </Panel>
          <Panel title="Room plan" icon="plan">
            <WeddingPlan client={client} venueId={venue.id} weddingId={wedding.id} />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Costs" icon="money">
            {costs.costs.length > 0 ? <Totals overview={costs} /> : <p>No costs yet.</p>}
            <LinkButton href={`/venue/${slug}/weddings/${wedding.id}/costs`} quiet>
              {costs.costs.length > 0 ? 'Costs and payments' : 'Add costs'}
            </LinkButton>
          </Panel>
          <Panel title="Supplies" icon="supplies">
            {supplies.supplies.length > 0 ? <SupplySummary overview={supplies} /> : <p>No supplies yet.</p>}
            <LinkButton href={`/venue/${slug}/weddings/${wedding.id}/supplies`} quiet>
              {supplies.supplies.length > 0 ? 'Supplies and orders' : 'Add supplies'}
            </LinkButton>
          </Panel>
          <Panel title="The couple" icon="mail">
            {emails.size > 0 ? (
              <ul>
                {[...emails.values()].map((email) => (
                  <li key={email} className="break-all">
                    {email} has joined
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nobody has joined yet.</p>
            )}
            <PendingInvitations venueId={venue.id} timeZone={venue.time_zone} invitations={wedding.invitations} />
            <InviteForm target={{ kind: 'couple', weddingId: wedding.id }} hint="Invite each partner separately." />
          </Panel>
          <Panel title="Details" icon="calendar">
            <WeddingForm
              {...choices}
              wedding={{
                id: wedding.id,
                coupleNames: wedding.couple_names,
                weddingDate: wedding.wedding_date,
                roomId: wedding.room_id,
                menuId: wedding.menu_id,
                rsvpDeadline: wedding.rsvp_deadline && dateInZone(wedding.rsvp_deadline, venue.time_zone),
              }}
            />
          </Panel>
          {canManage(role, 'data') && (
            <Panel title="Wedding data" icon="privacy">
              <WeddingData
                url={`/api/venues/${venue.id}/weddings/${wedding.id}`}
                coupleNames={wedding.couple_names}
                home={`/venue/${slug}`}
              />
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
