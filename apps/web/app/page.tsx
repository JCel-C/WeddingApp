import { productName } from '@repo/core'
import { redirect } from 'next/navigation'
import { sessionClient } from '../lib/supabase'
import { SignOutButton } from './sign-out-button'
import { Screen } from './ui'

/** Sends each person to their own area. */
export default async function HomePage() {
  const client = await sessionClient()
  const { data } = await client.auth.getUser()
  if (!data.user) redirect('/sign-in')

  const { data: memberships, error } = await client.from('venue_members').select('venue_id').eq('user_id', data.user.id)
  if (error) throw new Error('Could not read venue memberships')
  if (memberships.length > 0) redirect('/venue')

  return (
    <Screen title={productName}>
      <p>You’re signed in as {data.user.email}. Couples plan their wedding in the {productName} mobile app.</p>
      <SignOutButton />
    </Screen>
  )
}
