import { emailsOf, venuePage } from '../../../../lib/venue-page'
import { Card } from '../../../ui'
import { InviteForm } from '../invite-form'
import { PendingInvitations } from '../pending-invitations'
import { DeleteButton } from '../save'

export default async function TeamPage({ params }: PageProps<'/venue/[slug]/team'>) {
  const { slug } = await params
  const { client, venue, user } = await venuePage(slug, 'team')
  const [members, invitations] = await Promise.all([
    client.from('venue_members').select('user_id, role').eq('venue_id', venue.id).order('created_at').throwOnError(),
    client
      .from('invitations')
      .select('id, email, role, expires_at')
      .eq('venue_id', venue.id)
      .eq('kind', 'venue')
      .is('accepted_at', null)
      .is('revoked_at', null)
      .order('created_at')
      .throwOnError(),
  ])
  const emails = await emailsOf(members.data.map((member) => member.user_id))

  return (
    <>
      <h1 className="text-2xl font-semibold">Team</h1>
      <Card>
        <ul className="flex flex-col gap-2" aria-label="Team members">
          {members.data.map(({ user_id: id, role }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-all">
                {emails.get(id) ?? 'Unknown account'} ({role})
              </span>
              {id === user.id ? (
                <span className="text-sm text-muted">You</span>
              ) : (
                <DeleteButton url={`/api/venues/${venue.id}/members/${id}`} label="Remove from team" />
              )}
            </li>
          ))}
        </ul>
        <PendingInvitations venueId={venue.id} timeZone={venue.time_zone} invitations={invitations.data} />
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Invite someone</h2>
        <InviteForm target={{ kind: 'venue', venueId: venue.id }} />
      </Card>
    </>
  )
}
