import { calendarFile, occasion } from '@repo/core'
import { findGuestInvitation } from '../../../../lib/guest-links'

/** The wedding, for a guest's own calendar. Opening it changes nothing. */
export async function GET(_request: Request, { params }: RouteContext<'/i/[token]/calendar'>) {
  const invitation = await findGuestInvitation((await params).token)
  if (!invitation) return new Response('This link doesn’t work.', { status: 404 })
  const { weddingId, coupleNames, date, timeZone, invitedTo, parts, brand } = invitation
  // What the guest has to be in time for.
  const [first] = parts
  const what = occasion[invitedTo]
  const file = calendarFile({
    id: weddingId,
    title: `${what[0]!.toUpperCase()}${what.slice(1)} of ${coupleNames}`,
    date,
    startTime: first?.time ?? null,
    timeZone,
    place: [first?.atVenue && brand.name, first?.address].filter(Boolean).join(', '),
    now: new Date(),
  })
  return new Response(file, {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="wedding.ics"' },
  })
}
