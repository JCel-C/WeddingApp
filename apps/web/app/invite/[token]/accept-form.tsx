'use client'

import { minimumPasswordLength } from '@repo/core'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { Button, ErrorText, Field } from '../../ui'

export function AcceptForm({ token, email, signedIn }: { token: string; email: string; signedIn: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  async function accept(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password') ?? undefined
    setPending(true)
    setError(undefined)
    try {
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      if (response.ok) {
        router.replace('/')
        router.refresh()
        return
      }
      setError(((await response.json()) as { error: string }).error)
    } catch {
      setError('There’s no connection. Check it and try again.')
    }
    setPending(false)
  }

  return (
    <form onSubmit={accept} className="flex flex-col gap-4">
      <Field label="Email" type="email" autoComplete="username" value={email} readOnly />
      {!signedIn && (
        <Field
          label="Choose a password"
          hint={`At least ${minimumPasswordLength} characters`}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={minimumPasswordLength}
          maxLength={72}
          required
        />
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <Button disabled={pending}>{pending ? 'Accepting…' : 'Accept invitation'}</Button>
      {!signedIn && (
        <a className="underline" href={`/sign-in?invitation=${token}`}>
          I already have an account
        </a>
      )}
    </form>
  )
}
