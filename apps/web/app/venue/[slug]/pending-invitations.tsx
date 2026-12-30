import { dateInZone, formatPlainDate } from '@repo/core'
import { DeleteButton } from './save'

interface Invitation {
  id: string
  email: string
  role: string | null
  expires_at: string
}

export function PendingInvitations(props: { venueId: string; timeZone: string; invitations: Invitation[] }) {
  if (props.invitations.length === 0) return null
  return (
    <ul className="flex flex-col divide-y divide-line border-t border-line" aria-label="Pending invitations">
      {props.invitations.map(({ id, email, role, expires_at }) => {
        const date = formatPlainDate(dateInZone(expires_at, props.timeZone))
        const expired = new Date(expires_at) <= new Date()
        return (
          <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {email}
              {role && ` (${role})`}, {expired ? `expired ${date}, invite again to renew` : `invited, expires ${date}`}
            </span>
            <DeleteButton url={`/api/venues/${props.venueId}/invitations/${id}`} label="Cancel invitation" />
          </li>
        )
      })}
    </ul>
  )
}
