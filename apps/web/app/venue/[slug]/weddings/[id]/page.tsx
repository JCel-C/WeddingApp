import { canManage, dateInZone } from '@repo/core'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { readCosts } from '../../../../../lib/costs'
import { readSupplies } from '../../../../../lib/supplies'
import { emailsOf, venuePage } from '../../../../../lib/venue-page'
import { Card } from '../../../../ui'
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
        <h1 className="text-2xl break-words">Create wedding</h1>
        <WeddingForm {...choices} />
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
      <h1 className="text-2xl break-words">{wedding.couple_names}</h1>
      <Card>
        <h2 className="text-lg font-semibold">Final numbers</h2>
        <FinalVersions
          client={client}
          venue={venue}
          base={`/venue/${slug}/weddings/${wedding.id}`}
          wedding={{ id: wedding.id, finalised: wedding.status === 'finalised' }}
        />
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Live numbers</h2>
        <LiveNumbers weddingId={wedding.id} />
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Costs</h2>
        {costs.costs.length > 0 ? <Totals overview={costs} /> : <p>No costs yet.</p>}
        <Link href={`/venue/${slug}/weddings/${wedding.id}/costs`} className="self-start py-2 underline">
          {costs.costs.length > 0 ? 'Costs and payments' : 'Add costs'}
        </Link>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Supplies</h2>
        {supplies.supplies.length > 0 ? <SupplySummary overview={supplies} /> : <p>No supplies yet.</p>}
        <Link href={`/venue/${slug}/weddings/${wedding.id}/supplies`} className="self-start py-2 underline">
          {supplies.supplies.length > 0 ? 'Supplies and orders' : 'Add supplies'}
        </Link>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">The couple</h2>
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
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Room plan</h2>
        <WeddingPlan client={client} venueId={venue.id} weddingId={wedding.id} />
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Details</h2>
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
      </Card>
      {canManage(role, 'data') && (
        <Card>
          <h2 className="text-lg font-semibold">Wedding data</h2>
          <WeddingData
            url={`/api/venues/${venue.id}/weddings/${wedding.id}`}
            coupleNames={wedding.couple_names}
            home={`/venue/${slug}`}
          />
        </Card>
      )}
    </>
  )
}
