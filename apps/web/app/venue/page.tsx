import { formatPlainDate } from '@repo/core'
import { redirect } from 'next/navigation'
import { sessionClient } from '../../lib/supabase'
import { SignOutButton } from '../sign-out-button'
import { Screen } from '../ui'

export default async function VenuePage() {
  const client = await sessionClient()
  const { data } = await client.auth.getUser()
  if (!data.user) redirect('/sign-in')

  const { data: memberships, error } = await client
    .from('venue_members')
    .select('role, venues (id, name, weddings (id, couple_names, wedding_date))')
    .eq('user_id', data.user.id)
  if (error) throw new Error('Could not read the venue')
  if (memberships.length === 0) redirect('/')

  return (
    <Screen title="Your venue">
      {memberships.map(({ role, venues: venue }) => (
        <section key={venue.id} className="flex flex-col gap-2 rounded-lg bg-surface p-4">
          <h2 className="text-xl font-semibold">{venue.name}</h2>
          <p className="text-sm text-muted">
            {data.user.email}, {role === 'admin' ? 'venue admin' : 'staff'}
          </p>
          <h3 className="font-medium">Weddings</h3>
          {venue.weddings.length === 0 ? (
            <p>No weddings yet.</p>
          ) : (
            <ul>
              {venue.weddings
                .toSorted((a, b) => a.wedding_date.localeCompare(b.wedding_date))
                .map((wedding) => (
                  <li key={wedding.id}>
                    {wedding.couple_names}, {formatPlainDate(wedding.wedding_date)}
                  </li>
                ))}
            </ul>
          )}
        </section>
      ))}
      <SignOutButton />
    </Screen>
  )
}
