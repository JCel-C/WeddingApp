import { signOut } from './actions'
import { Icon } from './icon-mark'

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold hover:underline">
        <Icon name="leave" className="size-4.5" />
        Sign out
      </button>
    </form>
  )
}
