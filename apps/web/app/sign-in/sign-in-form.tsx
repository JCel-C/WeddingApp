'use client'

import { useActionState } from 'react'
import { signIn } from '../actions'
import { Button, ErrorText, Field } from '../ui'

export function SignInForm({ invitation }: { invitation?: string }) {
  const [state, action, pending] = useActionState(signIn, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      {invitation && <input type="hidden" name="invitation" value={invitation} />}
      <Field label="Email" name="email" type="email" autoComplete="username" defaultValue={state?.email} required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      {state && <ErrorText>{state.error}</ErrorText>}
      <Button disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  )
}
