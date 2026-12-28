import { redirect } from 'next/navigation'
import { sessionClient } from '../../lib/supabase'
import { SignOutButton } from '../sign-out-button'
import { Screen } from '../ui'

/** Goes straight to the person's venue, or lets them pick if they have several. */
export default async function VenuesPage() {
  const client = await sessionClient()
  const { data } = await client.auth.getUser()
  if (!data.user) redirect('/sign-in')

  const { data: memberships, error } = await client
    .from('venue_members')
    .select('venues (name, slug)')
    .eq('user_id', data.user.id)
  if (error) throw new Error('Could not read the venues')
  const [first, ...others] = memberships
  if (!first) redirect('/')
  if (others.length === 0) redirect(`/venue/${first.venues.slug}`)

  return (
    <Screen title="Your venues">
      <ul className="flex flex-col gap-2">
        {memberships.map(({ venues: venue }) => (
          <li key={venue.slug}>
            <a className="underline" href={`/venue/${venue.slug}`}>
              {venue.name}
            </a>
          </li>
        ))}
      </ul>
      <SignOutButton />
    </Screen>
  )
}
