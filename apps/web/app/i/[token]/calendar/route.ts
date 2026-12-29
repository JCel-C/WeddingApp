import { calendarFile, weddingAddress } from '@repo/core'
import { findGuestInvitation } from '../../../../lib/guest-links'

/** The wedding, for a guest's own calendar. Opening it changes nothing. */
export async function GET(_request: Request, { params }: RouteContext<'/i/[token]/calendar'>) {
  const invitation = await findGuestInvitation((await params).token)
  if (!invitation) return new Response('This link doesn’t work.', { status: 404 })
  const { weddingId, coupleNames, date, timeZone, card, venue, brand } = invitation
  const file = calendarFile({
    id: weddingId,
    title: `Wedding of ${coupleNames}`,
    date,
    startTime: card.startTime,
    timeZone,
    place: [brand.name, weddingAddress(card, venue)].filter(Boolean).join(', '),
    now: new Date(),
  })
  return new Response(file, {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="wedding.ics"' },
  })
}
