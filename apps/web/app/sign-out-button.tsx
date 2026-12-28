import { signOut } from './actions'

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button className="underline">Sign out</button>
    </form>
  )
}
